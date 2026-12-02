export class ApiError extends Error {
  status;
  details;
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

let onUnauthorized = null;
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function request(method, path, body) {
  const headers = { 'X-Requested-With': 'XMLHttpRequest' };
  if (body !== undefined && !(body instanceof FormData)) headers['Content-Type'] = 'application/json';
  const res = await fetch(`/api${path}`, {
    method,
    credentials: 'same-origin',
    headers,
    body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized?.();
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new ApiError(res.status, payload.error ?? `Request failed (${res.status})`, payload.details);
  }
  if (res.status === 204) return undefined;
  return await res.json();
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body) => request('POST', path, body ?? {}),
  patch: (path, body) => request('PATCH', path, body ?? {}),
  put: (path, body) => request('PUT', path, body ?? {}),
  delete: (path, body) => request('DELETE', path, body),
};

/** Download a file response (exports, reports) and save it with the server-provided name. */
export async function download(path, fallbackName) {
  const res = await fetch(`/api${path}`, { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } });
  if (!res.ok) {
    const payload = await res.json().catch(() => ({}));
    throw new ApiError(res.status, payload.error ?? `Download failed (${res.status})`);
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
export function toQuery(params) {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) value.forEach((v) => sp.append(key, String(v)));
    else sp.append(key, String(value));
  }
  const s = sp.toString();
  return s ? `?${s}` : '';
}

export function errorMessage(err) {
  if (err instanceof ApiError) {
    if (Array.isArray(err.details) && err.details.length) {
      return `${err.message}: ${err.details.map((d) => `${d.path} — ${d.message}`).join('; ')}`;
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
export function formErrorMessage(err) {
  if (err instanceof ApiError && Array.isArray(err.details) && err.details.length) {
    if (err.message !== 'Validation failed') return err.message;
    const messages = [...new Set(err.details.map((d) => d.message).filter(Boolean))];
    return messages.length ? messages.join('; ') : err.message;
  }
  return errorMessage(err);
}
