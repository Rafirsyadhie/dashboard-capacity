import { describe, expect, it } from 'vitest';
import { imageTypeOf, noteAuditChanges, noteTextWithImages, readNote } from '../src/lib/note-images.js';

const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const GIF = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)]);
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(8)]);
const file = (originalname, buffer) => ({ originalname, buffer, size: buffer.length });

describe('images on team notes (2026-12-14)', () => {
  it('reads the type from the first bytes: PNG, JPEG, GIF and WebP only', () => {
    expect(imageTypeOf(PNG)).toBe('image/png');
    expect(imageTypeOf(JPEG)).toBe('image/jpeg');
    expect(imageTypeOf(GIF)).toBe('image/gif');
    expect(imageTypeOf(WEBP)).toBe('image/webp');
    expect(imageTypeOf(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(imageTypeOf(Buffer.from('%PDF-1.7 something'))).toBeNull();
    expect(imageTypeOf(Buffer.alloc(0))).toBeNull();
  });

  it('takes text, images or both, in the order attached', () => {
    const { body, images } = readNote({ body: '  Bukti  ' }, [file('a.png', PNG), file('b.gif', GIF)]);
    expect(body).toBe('Bukti');
    expect(images.map((i) => [i.position, i.fileName, i.contentType, i.sizeBytes])).toEqual([
      [0, 'a.png', 'image/png', PNG.length],
      [1, 'b.gif', 'image/gif', GIF.length],
    ]);
    expect(readNote({}, [file('a.png', PNG)]).body).toBe('');
    expect(readNote({ body: 'Teks saja' }).images).toEqual([]);
  });

  it('refuses an empty note and files that are not images, naming them', () => {
    expect(() => readNote({ body: '   ' }, [])).toThrow('Write a note or attach an image.');
    expect(() => readNote({ body: 'x' }, [file('a.png', PNG), file('evil.png', Buffer.from('<svg onload="x"/>   '))])).toThrow(/evil\.png/);
    expect(() => readNote({ body: 'x'.repeat(4001) }, [])).toThrow();
  });

  it('cleans file names and names an unnamed image', () => {
    const { images } = readNote({}, [file('a"b/c\\d\n.png', PNG), file('', GIF)]);
    expect(images.map((i) => i.fileName)).toEqual(['abcd.png', 'image-2.gif']);
  });

  it('lists the images in the audit and counts them in the reports', () => {
    expect(noteAuditChanges('Teks', [{ fileName: 'a.png' }, { fileName: 'b.gif' }])).toEqual([
      { field: 'note', oldValue: null, newValue: 'Teks' },
      { field: 'images', oldValue: null, newValue: 'a.png, b.gif' },
    ]);
    expect(noteAuditChanges('', [{ fileName: 'a.png' }])).toEqual([{ field: 'images', oldValue: null, newValue: 'a.png' }]);
    expect(noteTextWithImages('Teks', 0)).toBe('Teks');
    expect(noteTextWithImages('Teks', 2)).toBe('Teks [2 images in the app]');
    expect(noteTextWithImages('', 1)).toBe('[1 image in the app]');
  });
});
