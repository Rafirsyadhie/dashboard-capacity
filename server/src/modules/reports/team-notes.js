import { formatDisplayDate, todayUtc } from '../../lib/dates.js';
import { noteTextWithImages } from '../../lib/note-images.js';
import { prisma } from '../../lib/prisma.js';
import { pdfTable } from './pdf.js';

/**
 * Team notes in the reports (added 2026-12-01 at the project owner's request): the notes users
 * wrote on an EOS record or a patching finding, next to the sheet's own note columns (Remark, and
 * Note on Patching). Excel and CSV get a "Team notes (app)" column; the PDF a "Team notes" section.
 * A note's images stay in the app; the reports say how many it has (2026-12-14).
 */

const CHUNK = 5000;
/** Excel's limit for one cell. */
const CELL_MAX = 32_000;

function group(rows) {
  const map = new Map();
  for (const n of rows) {
    const list = map.get(n.parentId) ?? [];
    // The date the note was written in the app's time zone.
    list.push({ date: formatDisplayDate(todayUtc(undefined, n.createdAt)), author: n.author?.fullName ?? 'Deleted user', body: noteTextWithImages(n.body, n._count?.images) });
    map.set(n.parentId, list);
  }
  return map;
}

async function inChunks(ids, load) {
  const out = [];
  for (let i = 0; i < ids.length; i += CHUNK) out.push(...(await load(ids.slice(i, i + CHUNK))));
  return out;
}

const ORDER = [{ createdAt: 'desc' }, { id: 'desc' }];
const AUTHOR = { author: { select: { fullName: true } }, _count: { select: { images: true } } };

/** Team notes per EOS record id, newest first. */
export async function eosTeamNotes(ids) {
  const rows = await inChunks(ids, (chunk) => prisma.eosRecordNote.findMany({ where: { eosRecordId: { in: chunk } }, orderBy: ORDER, include: AUTHOR }));
  return group(rows.map((n) => ({ ...n, parentId: n.eosRecordId })));
}

/** Team notes per patching finding id, newest first. */
export async function patchingTeamNotes(ids) {
  const rows = await inChunks(ids, (chunk) => prisma.patchingItemNote.findMany({ where: { patchingItemId: { in: chunk } }, orderBy: ORDER, include: AUTHOR }));
  return group(rows.map((n) => ({ ...n, parentId: n.patchingItemId })));
}

/** All notes of one row in one cell, newest first: "1 Dec 2026 · Name: text", one per line. */
export function teamNotesText(notes) {
  if (!notes?.length) return null;
  const text = notes.map((n) => `${n.date} · ${n.author}: ${n.body}`).join('\n');
  return text.length > CELL_MAX ? `${text.slice(0, CELL_MAX)}… (cut; see the app for every note)` : text;
}

/** Inserts the Team notes column right after the column headed `after` (at the end when there is none). */
export function withTeamNotesColumn(columns, notes, after) {
  const col = { header: 'Team notes (app)', value: (r) => teamNotesText(notes.get(r.id)), width: 60, wrap: true };
  const i = columns.findIndex((c) => c.header === after);
  return i < 0 ? [...columns, col] : [...columns.slice(0, i + 1), col, ...columns.slice(i + 1)];
}

/** The PDF's Team notes section: one line per note of the listed rows, in the order of the rows. */
export function teamNotesPdf(rows, notes, subjectHeaders, subject, subjectWidths) {
  const body = rows.flatMap((r) => (notes.get(r.id) ?? []).map((n) => [...subject(r), n.date, n.author, n.body]));
  return [
    // headlineLevel: moved to the next page with the table rather than left alone at a page's foot (pdf.js).
    { text: 'Team notes', fontSize: 10, bold: true, color: '#12325b', margin: [0, 14, 0, 2], headlineLevel: 1 },
    { text: 'Notes the team wrote in the app on the records listed above, newest first.', fontSize: 7, color: '#5a6a7f', margin: [0, 0, 0, 4], headlineLevel: 2 },
    body.length ? pdfTable([...subjectHeaders, 'Date', 'Written by', 'Note'], body, [...subjectWidths, 50, 90, '*']) : { text: 'No team notes on these records.', fontSize: 7.5, color: '#5a6a7f' },
  ];
}
