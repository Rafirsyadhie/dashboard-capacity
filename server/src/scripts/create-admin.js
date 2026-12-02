/**
 * Create the first administrator in a fresh (production) database.
 *   ADMIN_PASSWORD='…' npm run create-admin -w server -- --username jdoe --name "Jane Doe" [--email j@corp]
 * The password is read from the ADMIN_PASSWORD environment variable so it never appears in shell history.
 */
import '../config/env.js';
import { hashPassword, passwordPolicyError } from '../auth/password.js';
import { ROLE_CODES } from '../auth/permissions.js';
import { prisma } from '../lib/prisma.js';

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i > -1 ? process.argv[i + 1] : undefined;
};

async function main() {
  const username = arg('username');
  const fullName = arg('name');
  const email = arg('email') ?? null;
  const password = process.env.ADMIN_PASSWORD ?? '';
  if (!username || !fullName) throw new Error('Usage: --username <name> --name "<full name>" [--email <email>] with ADMIN_PASSWORD set');
  const policy = passwordPolicyError(password);
  if (policy) throw new Error(`ADMIN_PASSWORD: ${policy}`);
  const role = await prisma.role.findUnique({ where: { code: ROLE_CODES.ADMIN } });
  if (!role) throw new Error('Roles are missing. Run "npm run db:seed -- --config-only" first.');
  if (await prisma.user.findUnique({ where: { username } })) throw new Error(`User "${username}" already exists.`);
  await prisma.user.create({ data: { username, fullName, email, roleId: role.id, passwordHash: await hashPassword(password) } });
  await prisma.auditLog.create({ data: { username: 'system', action: 'USER_CREATE', entityType: 'user', summary: `Administrator "${username}" created from the command line` } });
  console.log(`Administrator "${username}" created.`);
}

main()
  .catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
