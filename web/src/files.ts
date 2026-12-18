// What the backend accepts (src/controllers/attachments.controller.js)
export const MAX_FILES = 4;
const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_BYTES = 100 * 1024;

// The type comes from the extension: Windows can give .csv as application/vnd.ms-excel
// and .md as no type at all, and the server checks the type against the content
const TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  pdf: 'application/pdf',
  txt: 'text/plain',
  md: 'text/markdown',
  csv: 'text/csv',
  json: 'application/json',
};

// For <input type="file" accept>
export const ACCEPT = Object.keys(TYPES)
  .map((ext) => `.${ext}`)
  .join(',');

// 2048 -> "2 KB", 1572864 -> "1.5 MB"
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type Kind = 'image' | 'pdf' | 'text';

function kindOf(type: string): Kind {
  if (type.startsWith('image/')) return 'image';
  if (type === 'application/pdf') return 'pdf';
  return 'text';
}

export type FileCheckResult = { type: string; kind: Kind } | { error: string };

// Returns { type, kind } for a file the server accepts, or { error } with a short reason
export function checkFile(file: File): FileCheckResult {
  // file.name has a dot here, so split() always has at least 2 parts and pop() can't be undefined
  const ext = file.name.includes('.') ? file.name.split('.').pop()!.toLowerCase() : '';
  // Own keys only: "constructor" or "__proto__" are not file types
  const type = Object.hasOwn(TYPES, ext) ? TYPES[ext] : undefined;
  if (!type) return { error: 'Unsupported type' };
  const kind = kindOf(type);
  if (file.size === 0) return { error: 'Empty file' };
  if (kind === 'text' && file.size > MAX_TEXT_BYTES) return { error: 'Too large (max 100 KB)' };
  if (file.size > MAX_FILE_BYTES) return { error: 'Too large (max 5 MB)' };
  return { type, kind };
}
