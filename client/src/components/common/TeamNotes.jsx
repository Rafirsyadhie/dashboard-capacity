import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, ExternalLink, ImagePlus, Loader2, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { NoteSnapshot } from '@/components/common/NoteSnapshot';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { api, errorMessage } from '@/lib/api';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/utils';

/**
 * Team notes on an EOS record or a patching finding. A note can carry images (2026-12-14):
 * attached, pasted (screenshots) or dropped, several per note. Same limits as the server
 * (server/src/lib/note-images.js).
 */
const MAX_IMAGES = 10;
const MAX_MB = 5;
const IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/gif', 'image/webp'];
const EXTENSION = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };

/** The notes, newest first, each with its images. */
export function TeamNoteList({ notes, patching = false }) {
  if (!notes.length) return <p className="text-sm text-muted-foreground">No notes yet.</p>;
  return (
    <ul className="space-y-3">
      {notes.map((n) => (
        <li key={n.id} className="text-sm">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
            <span>
              <span className="font-medium text-foreground">{n.author}</span> · {formatDateTime(n.createdAt)}
            </span>
            <NoteSnapshot priority={n.priority} status={n.status} patching={patching} />
          </div>
          {n.body && <p className="mt-0.5 whitespace-pre-line break-words">{n.body}</p>}
          {n.images?.length > 0 && <NoteImages images={n.images} />}
        </li>
      ))}
    </ul>
  );
}

function NoteImages({ images }) {
  const [open, setOpen] = useState(null);
  return (
    <>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {images.map((img, i) => (
          <button
            key={img.id}
            type="button"
            onClick={() => setOpen(i)}
            title={img.fileName}
            aria-label={`View ${img.fileName}`}
            className="overflow-hidden rounded-md border bg-muted outline-none transition-opacity hover:opacity-85 focus-visible:ring-2 focus-visible:ring-ring"
          >
            <img src={`/api${img.url}`} alt={img.fileName} loading="lazy" className="size-20 object-cover" />
          </button>
        ))}
      </div>
      <ImageViewer images={images} index={open} onIndex={setOpen} />
    </>
  );
}

/** One image large, with previous / next (buttons or arrow keys) when the note has several. */
function ImageViewer({ images, index, onIndex }) {
  // Keeps the last image on screen while the dialog closes.
  const last = useRef(0);
  if (index !== null) last.current = index;
  const i = Math.min(last.current, images.length - 1);
  const img = images[i];
  const many = images.length > 1;
  const go = (step) => onIndex((i + step + images.length) % images.length);
  if (!img) return null;
  return (
    <Dialog open={index !== null} onOpenChange={(o) => !o && onIndex(null)}>
      <DialogContent
        className="sm:max-w-5xl"
        onKeyDown={(e) => {
          if (!many) return;
          if (e.key === 'ArrowRight') go(1);
          if (e.key === 'ArrowLeft') go(-1);
        }}
      >
        <DialogTitle className="truncate pr-8 text-sm">{img.fileName}</DialogTitle>
        <DialogDescription className="sr-only">An image attached to a team note.</DialogDescription>
        <img src={`/api${img.url}`} alt={img.fileName} className="mx-auto max-h-[70vh] w-auto max-w-full rounded-md object-contain" />
        <div className="flex items-center justify-between gap-2">
          <span className="num text-xs text-muted-foreground">{many ? `${i + 1} of ${images.length}` : null}</span>
          <div className="flex items-center gap-1.5">
            {many && (
              <>
                <Button variant="outline" size="icon" onClick={() => go(-1)} aria-label="Previous image">
                  <ChevronLeft />
                </Button>
                <Button variant="outline" size="icon" onClick={() => go(1)} aria-label="Next image">
                  <ChevronRight />
                </Button>
              </>
            )}
            <Button variant="outline" size="sm" asChild>
              <a href={`/api${img.url}`} target="_blank" rel="noreferrer">
                <ExternalLink />
                Open full size
              </a>
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function readAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** The form under the notes: text, images, or both. `path` is the API path the note is posted to. */
export function TeamNoteForm({ path, queryKey }) {
  const qc = useQueryClient();
  const [body, setBody] = useState('');
  const [files, setFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  const input = useRef(null);
  const nextKey = useRef(0);

  const add = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append('body', body);
      for (const f of files) form.append('images', f.file, f.file.name);
      return api.post(path, form);
    },
    onSuccess: async () => {
      setBody('');
      setFiles([]);
      await qc.invalidateQueries({ queryKey });
      toast.success('Note added');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  const addFiles = (list, pasted = false) => {
    const refused = [];
    const accepted = [];
    let count = files.length;
    for (const file of list) {
      if (!IMAGE_TYPES.includes(file.type)) refused.push(`${file.name}: not a PNG, JPG, GIF or WebP image`);
      else if (file.size > MAX_MB * 1024 * 1024) refused.push(`${file.name}: larger than ${MAX_MB} MB`);
      else if (count >= MAX_IMAGES) refused.push(`${file.name}: a note holds at most ${MAX_IMAGES} images`);
      else {
        count += 1;
        // A pasted screenshot is called image.png by the browser; number it instead.
        accepted.push(pasted ? new File([file], `pasted-image-${count}.${EXTENSION[file.type]}`, { type: file.type }) : file);
      }
    }
    if (refused.length) toast.error(refused.length === 1 ? refused[0] : `${refused.length} files were not added`, refused.length > 1 ? { description: refused.join('\n') } : undefined);
    if (!accepted.length) return;
    const items = accepted.map((file) => ({ key: nextKey.current++, file, url: null }));
    setFiles((prev) => [...prev, ...items]);
    for (const item of items) {
      readAsDataUrl(item.file)
        .then((url) => setFiles((prev) => prev.map((p) => (p.key === item.key ? { ...p, url } : p))))
        .catch(() => {});
    }
  };

  const canSend = (body.trim() || files.length > 0) && !add.isPending;
  return (
    <form
      className="mt-3 space-y-2"
      onSubmit={(e) => {
        e.preventDefault();
        if (canSend) add.mutate();
      }}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes('Files')) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false);
      }}
      onDrop={(e) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setDragging(false);
        addFiles(e.dataTransfer.files);
      }}
    >
      <Textarea
        rows={2}
        maxLength={4000}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onPaste={(e) => {
          const images = [...e.clipboardData.files].filter((f) => f.type.startsWith('image/'));
          // Cells copied from Excel come as text and as a picture: keep the text.
          if (!images.length || e.clipboardData.getData('text/plain').trim()) return;
          e.preventDefault();
          addFiles(images, true);
        }}
        placeholder="Add a note for the team…"
        aria-label="New note"
        className={cn(dragging && 'border-primary ring-2 ring-primary/30')}
      />
      {files.length > 0 && (
        <ul className="flex flex-wrap gap-2" aria-label="Images to attach">
          {files.map((f) => (
            <li key={f.key} className="relative" title={f.file.name}>
              {f.url ? <img src={f.url} alt={f.file.name} className="size-16 rounded-md border object-cover" /> : <div className="size-16 rounded-md border bg-muted" />}
              <button
                type="button"
                onClick={() => setFiles((prev) => prev.filter((p) => p.key !== f.key))}
                aria-label={`Remove ${f.file.name}`}
                className="absolute -top-1.5 -right-1.5 grid size-5 place-items-center rounded-full border bg-background text-muted-foreground shadow-sm hover:text-foreground"
              >
                <X className="size-3" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" size="sm" variant="outline" disabled={!canSend}>
          {add.isPending && <Loader2 className="animate-spin" />}
          Add note
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => input.current?.click()} disabled={files.length >= MAX_IMAGES || add.isPending}>
          <ImagePlus />
          Attach images
        </Button>
        <input
          ref={input}
          type="file"
          accept={IMAGE_TYPES.join(',')}
          multiple
          hidden
          onChange={(e) => {
            addFiles(e.target.files);
            e.target.value = '';
          }}
        />
        <span className="text-xs text-muted-foreground">
          Up to {MAX_IMAGES} images per note, {MAX_MB} MB each; you can also paste or drop them.
        </span>
      </div>
    </form>
  );
}
