export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: { path: string; message: string }[] | unknown,
  ) {
    super(message);
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

type Body = Record<string, unknown> | unknown[] | FormData | undefined;

async function request<T>(method: string, path: string, body?: Body): Promise<T> {
  const headers: Record<string, string> = { 'X-Requested-With': 'XMLHttpRequest' };
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized?.();
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}) as Record<string, unknown>);
    throw new ApiError(res.status, (payload.error as string) ?? `Request failed (${res.status})`, payload.details);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: Body) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body?: Body) => request<T>('PATCH', path, body ?? {}),
  put: <T>(path: string, body?: Body) => request<T>('PUT', path, body ?? {}),
  delete: <T>(path: string, body?: Body) => request<T>('DELETE', path, body),
};

/** Download a file response (exports, reports) and save it with the server-provided name. */
export async function download(path: string, fallbackName: string): Promise<void> {
  const res = await fetch(`/api${path}`, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}) as Record<string, unknown>);
    throw new ApiError(res.status, (payload.error as string) ?? `Download failed (${res.status})`);
  }
  const disposition = res.headers.get('content-disposition') ?? '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = match?.[1] ?? fallbackName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Build a query string; arrays become repeated keys (?a=1&a=2) so values may contain commas. */
export function toQuery(params: Record<string, string | number | boolean | (string | number)[] | null | undefined>): string {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => sp.append(key, String(v)));
    else sp.append(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (Array.isArray(err.details) && err.details.length) {
      return `${err.message}: ${(err.details as { path: string; message: string }[]).map((d) => `${d.path} — ${d.message}`).join('; ')}`;
    }
    return err.message;
  }
  return err instanceof Error ? err.message : 'Something went wrong';
}

/**
 * The toast text for a form that already shows each field's error under the field: the
 * field messages without their internal keys for "Validation failed", otherwise the main
 * message alone. errorMessage repeated both, e.g. 'Model "X" is already in the reference:
 * model — This model is already in the reference' (fixed 2026-11-30).
 */
export function formErrorMessage(err: unknown): string {
  if (err instanceof ApiError && Array.isArray(err.details) && err.details.length) {
    if (err.message !== 'Validation failed') return err.message;
    const messages = [...new Set((err.details as { path: string; message: string }[]).map((d) => d.message).filter(Boolean))];
    return messages.length ? messages.join('; ') : err.message;
  }
  return errorMessage(err);
}
