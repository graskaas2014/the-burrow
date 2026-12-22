/** Memory practice uses only the text supplied by the author. */
export type ResolvedPassage = {
  kind: 'ok';
  canonical: string;
  verses: { n: number; text: string }[];
};

export function passageIdentity(reference: string | null): string | null {
  return reference?.trim().replace(/\s+/g, ' ').toLowerCase() || null;
}

export function resolvePassage(reference: string | null, text: string, extras?: unknown): ResolvedPassage | { kind: 'error'; message: string } {
  if (!reference?.trim() || !text.trim()) return { kind: 'error', message: 'A title and text are required' };
  const verses = storedLines(text, extras) ?? [{ n: 1, text }];
  return { kind: 'ok', canonical: reference.trim(), verses };
}

// Older prepared cards store one initial per word, with the original line number.
// Rebuild the boundaries from that metadata. parseVerseExtras validates the
// actual initials and exercises against the author's text before using them.
function storedLines(text: string, extras: unknown): ResolvedPassage['verses'] | null {
  if (!extras) return null;
  let parsed: unknown = extras;
  if (typeof extras === 'string') {
    try { parsed = JSON.parse(extras); } catch { return null; }
  }
  if (!parsed || typeof parsed !== 'object' || !('fl' in parsed) || !Array.isArray(parsed.fl)) return null;
  const words = text.split(/\s+/);
  const lines: ResolvedPassage['verses'] = [];
  let offset = 0;
  for (const line of parsed.fl) {
    if (!Number.isSafeInteger(line?.verse) || line.verse < 1 || typeof line.letters !== 'string') return null;
    const end = offset + line.letters.split(' ').length;
    if (end > words.length) return null;
    lines.push({ n: line.verse, text: words.slice(offset, end).join(' ') });
    offset = end;
  }
  return offset === words.length && lines.map(line => line.text).join(' ') === text ? lines : null;
}
