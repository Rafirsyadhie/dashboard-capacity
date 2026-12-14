import multer from 'multer';
import { z } from 'zod';
import { badRequest, HttpError, parse } from './http.js';

/**
 * Images on team notes (2026-12-14), EOS and Patching alike: a note can carry up to
 * MAX_NOTE_IMAGES images of at most MAX_NOTE_IMAGE_MB each, PNG, JPEG, GIF or WebP. The type is
 * read from the file's first bytes, not from its name or the browser's word; anything else
 * (SVG included) is refused. The bytes are stored in the database with the note.
 */
export const MAX_NOTE_IMAGES = 10;
export const MAX_NOTE_IMAGE_MB = 5;
/** Transaction options for saving a note: up to 50 MB of images can take longer than Prisma's 5 s default. */
export const NOTE_TX = { timeout: 60_000 };

const upload = multer({
  storage: multer.memoryStorage(),
  // File names in UTF-8 (busboy reads them as Latin-1 unless told otherwise).
  defParamCharset: 'utf8',
  limits: { fileSize: MAX_NOTE_IMAGE_MB * 1024 * 1024, files: MAX_NOTE_IMAGES, fields: 5 },
});

/** Reads a multipart note (text field "body", files "images"); a JSON note passes through untouched. */
export function noteImageUpload(req, res, next) {
  upload.array('images')(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(413, `Each image must be ${MAX_NOTE_IMAGE_MB} MB or smaller.`));
    if (err.code === 'LIMIT_FILE_COUNT') return next(badRequest(`Attach at most ${MAX_NOTE_IMAGES} images to one note.`));
    if (err instanceof multer.MulterError) return next(badRequest(err.message));
    return next(err);
  });
}

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const EXTENSION = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };

/** The image type from the file's signature, or null when it is not a PNG, JPEG, GIF or WebP image. */
export function imageTypeOf(buffer) {
  if (!buffer || buffer.length < 12) return null;
  if (buffer.subarray(0, 8).equals(PNG)) return 'image/png';
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  const head = buffer.subarray(0, 12).toString('latin1');
  if (head.startsWith('GIF87a') || head.startsWith('GIF89a')) return 'image/gif';
  if (head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP') return 'image/webp';
  return null;
}

function fileNameOf(name, index, contentType) {
  const cleaned = String(name ?? '')
    .replace(/[\u0000-\u001f\u007f"\\/]/g, '')
    .trim()
    .slice(0, 200);
  return cleaned || `image-${index + 1}.${EXTENSION[contentType]}`;
}

const noteSchema = z.object({ body: z.string().trim().max(4000).default('') });

/**
 * The note's text and its images, checked; the images in the order attached, ready to store.
 * A note needs text, an image, or both.
 */
export function readNote(reqBody, files = []) {
  const { body } = parse(noteSchema, reqBody ?? {});
  const refused = [];
  const images = files.map((f, i) => {
    const contentType = imageTypeOf(f.buffer);
    if (!contentType) refused.push(f.originalname || `file ${i + 1}`);
    return { position: i, fileName: fileNameOf(f.originalname, i, contentType), contentType, sizeBytes: f.size, data: f.buffer };
  });
  if (refused.length) throw badRequest(`Only PNG, JPG, GIF and WebP images can be attached: ${refused.join(', ')}`);
  if (!body && !images.length) throw badRequest('Write a note or attach an image.');
  return { body, images };
}

/** The audit changes of a new note: its text and the names of its images. */
export function noteAuditChanges(body, images) {
  return [
    ...(body ? [{ field: 'note', oldValue: null, newValue: body }] : []),
    ...(images.length ? [{ field: 'images', oldValue: null, newValue: images.map((i) => i.fileName).join(', ') }] : []),
  ];
}

/** " with 2 images" for an audit summary; empty without images. */
export function withImagesSuffix(images) {
  return images.length ? ` with ${images.length} ${images.length === 1 ? 'image' : 'images'}` : '';
}

/** Prisma include for a note's images, without their bytes. */
export const NOTE_IMAGES_INCLUDE = { images: { select: { id: true, fileName: true, sizeBytes: true }, orderBy: { position: 'asc' } } };

/** A note's images for the API; `base` is the path the image ids are appended to (under /api). */
export function noteImagesJson(images, base) {
  return (images ?? []).map((i) => ({ id: i.id, fileName: i.fileName, sizeBytes: i.sizeBytes, url: `${base}/${i.id}` }));
}

/** A note's text in the reports, with the number of its images (the images stay in the app). */
export function noteTextWithImages(body, imageCount) {
  const tag = imageCount ? `[${imageCount} ${imageCount === 1 ? 'image' : 'images'} in the app]` : '';
  return [body, tag].filter(Boolean).join(' ');
}

/** Sends one stored image; it is shown in the browser, never run (no script, no styles from it). */
export function sendNoteImage(res, image) {
  const ascii = image.fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
  const data = Buffer.from(image.data);
  res.set({
    'Content-Type': image.contentType,
    'Content-Length': String(data.length),
    'Content-Disposition': `inline; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(image.fileName)}`,
    'Cache-Control': 'private, max-age=3600',
    'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'",
  });
  res.end(data);
}
