import { Router } from 'express';
import { z } from 'zod';
import { currentUser, requirePermission } from '../auth/middleware';
import { hashPassword, passwordPolicyError } from '../auth/password';
import { PERMISSIONS, ROLE_CODES } from '../auth/permissions';
import { revokeAllSessionsForUser } from '../auth/session';
import { auditContext, writeAudit, type FieldChange } from '../lib/audit';
import { badRequest, conflict, notFound, parse } from '../lib/http';
import { prisma } from '../lib/prisma';

export const usersRouter = Router();
usersRouter.use(requirePermission(PERMISSIONS.USERS_MANAGE));

const publicUser = {
  id: true,
  username: true,
  fullName: true,
  email: true,
  isActive: true,
  lastLoginAt: true,
  lockedUntil: true,
  createdAt: true,
  role: { select: { id: true, code: true, name: true } },
  team: { select: { id: true, name: true } },
} as const;

usersRouter.get('/', async (_req, res) => {
  const [users, roles, teams] = await Promise.all([
    prisma.user.findMany({ select: publicUser, orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }] }),
    prisma.role.findMany({ include: { permissions: true }, orderBy: { id: 'asc' } }),
    prisma.team.findMany({ orderBy: { name: 'asc' } }),
  ]);
  res.json({
    users,
    roles: roles.map((r) => ({ id: r.id, code: r.code, name: r.name, description: r.description, permissions: r.permissions.map((p) => p.permissionCode) })),
    teams,
  });
});

/** Team: picked from the list or typed in (2026-11-30). A new name creates the team. */
const teamNameField = z.string().trim().max(100).nullable().optional();

async function teamIdFor(name: string | null | undefined, teamId: number | null | undefined) {
  if (name === undefined) return teamId;
  const clean = (name ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  // Case is ignored, so "infra ops" reuses "Infra Ops".
  const existing = await prisma.team.findFirst({ where: { name: { equals: clean, mode: 'insensitive' } }, select: { id: true } });
  if (existing) return existing.id;
  const team = await prisma.team.create({ data: { name: clean } });
  return team.id;
}

const createSchema = z.object({
  username: z.string().trim().min(3).max(50).regex(/^[a-zA-Z0-9._-]+$/, 'Use letters, digits, dot, dash or underscore'),
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(150).nullable().optional().or(z.literal('').transform(() => null)),
  roleId: z.number().int().positive(),
  teamId: z.number().int().positive().nullable().optional(),
  teamName: teamNameField,
  password: z.string().min(1).max(200),
});

usersRouter.post('/', async (req, res) => {
  const body = parse(createSchema, req.body);
  const policy = passwordPolicyError(body.password);
  if (policy) throw badRequest('Validation failed', [{ path: 'password', message: policy }]);
  // Usernames and e-mail addresses ignore case: "Admin" is the same user as "admin".
  if (await prisma.user.findFirst({ where: { username: { equals: body.username, mode: 'insensitive' } } })) throw conflict('That username is already taken.');
  if (body.email && (await prisma.user.findFirst({ where: { email: { equals: body.email, mode: 'insensitive' } } }))) throw conflict('That email address is already used.');
  const role = await prisma.role.findUnique({ where: { id: body.roleId } });
  if (!role) throw badRequest('Unknown role');
  const teamId = (await teamIdFor(body.teamName, body.teamId)) ?? null;
  const user = await prisma.user.create({
    data: { username: body.username, fullName: body.fullName, email: body.email ?? null, roleId: body.roleId, teamId, passwordHash: await hashPassword(body.password) },
    select: publicUser,
  });
  await writeAudit(prisma, auditContext(req), {
    action: 'USER_CREATE',
    entityType: 'user',
    entityId: user.id,
    summary: `Created user "${user.username}" with role ${role.name}`,
    changes: [
      { field: 'username', oldValue: null, newValue: user.username },
      { field: 'role', oldValue: null, newValue: role.code },
      { field: 'team', oldValue: null, newValue: user.team?.name ?? null },
    ],
  });
  res.status(201).json(user);
});

const updateSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().email().max(150).nullable().optional().or(z.literal('').transform(() => null)),
  roleId: z.number().int().positive().optional(),
  teamId: z.number().int().positive().nullable().optional(),
  teamName: teamNameField,
  isActive: z.boolean().optional(),
  password: z.string().min(1).max(200).optional(),
  unlock: z.boolean().optional(),
});

usersRouter.patch('/:id', async (req, res) => {
  const me = currentUser(req);
  const id = Number(req.params.id);
  const { teamName, ...body } = parse(updateSchema, req.body);
  const existing = await prisma.user.findUnique({ where: { id }, include: { role: true, team: true } });
  if (!existing) throw notFound('User not found');

  // Guard rails: an administrator cannot lock themselves out, and the last active admin stays.
  if (id === me.id && (body.isActive === false || (body.roleId && body.roleId !== existing.roleId))) {
    throw badRequest('You cannot deactivate your own account or change your own role.');
  }
  const newRole = body.roleId ? await prisma.role.findUnique({ where: { id: body.roleId } }) : existing.role;
  if (!newRole) throw badRequest('Unknown role');
  if (existing.role.code === ROLE_CODES.ADMIN && existing.isActive && (newRole.code !== ROLE_CODES.ADMIN || body.isActive === false)) {
    const admins = await prisma.user.count({ where: { isActive: true, role: { code: ROLE_CODES.ADMIN } } });
    if (admins <= 1) throw badRequest('At least one active administrator is required.');
  }
  if (body.password) {
    const policy = passwordPolicyError(body.password);
    if (policy) throw badRequest('Validation failed', [{ path: 'password', message: policy }]);
  }
  if (body.email && body.email !== existing.email && (await prisma.user.findFirst({ where: { email: { equals: body.email, mode: 'insensitive' }, id: { not: id } } }))) throw conflict('That email address is already used.');

  if (teamName !== undefined) body.teamId = await teamIdFor(teamName, undefined);
  const newTeam = body.teamId === undefined ? existing.team : body.teamId === null ? null : await prisma.team.findUnique({ where: { id: body.teamId } });
  const changes: FieldChange[] = [];
  const track = (field: string, a: unknown, b: unknown) => {
    if ((a ?? null) !== (b ?? null)) changes.push({ field, oldValue: a === null || a === undefined ? null : String(a), newValue: b === null || b === undefined ? null : String(b) });
  };
  if (body.fullName !== undefined) track('fullName', existing.fullName, body.fullName);
  if (body.email !== undefined) track('email', existing.email, body.email);
  if (body.roleId !== undefined) track('role', existing.role.code, newRole.code);
  if (body.teamId !== undefined) track('team', existing.team?.name, newTeam?.name);
  if (body.isActive !== undefined) track('isActive', existing.isActive, body.isActive);
  if (body.password) changes.push({ field: 'password', oldValue: null, newValue: '(reset by administrator)' });
  if (body.unlock && existing.lockedUntil) changes.push({ field: 'lockedUntil', oldValue: existing.lockedUntil.toISOString(), newValue: null });
  if (changes.length === 0) return res.json({ id, changed: [] });

  await prisma.user.update({
    where: { id },
    data: {
      fullName: body.fullName,
      email: body.email,
      roleId: body.roleId,
      teamId: body.teamId,
      isActive: body.isActive,
      ...(body.password ? { passwordHash: await hashPassword(body.password), passwordChangedAt: new Date() } : {}),
      ...(body.unlock ? { lockedUntil: null, failedLoginCount: 0 } : {}),
    },
  });
  // Access changes take effect immediately.
  if (body.isActive === false || (body.roleId && body.roleId !== existing.roleId) || body.password) await revokeAllSessionsForUser(id);
  const roleChanged = changes.some((c) => c.field === 'role');
  const unlockOnly = changes.length === 1 && changes[0].field === 'lockedUntil';
  await writeAudit(prisma, auditContext(req), {
    action: roleChanged ? 'USER_ROLE_CHANGE' : body.isActive === false ? 'USER_DEACTIVATE' : unlockOnly ? 'USER_UNLOCK' : 'USER_UPDATE',
    entityType: 'user',
    entityId: id,
    summary: `Updated user "${existing.username}": ${changes.map((c) => c.field).join(', ')}`,
    changes,
  });
  res.json({ id, changed: changes.map((c) => c.field) });
});
