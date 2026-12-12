export type TranslatorNoteSegment =
  | { type: 'text'; value: string }
  | { type: 'note'; value: string };

const NOTE_PREFIX = '（译注：';

/** Find matching full-width closing paren index for a note starting at `startIndex`. */
function findClosingParen(value: string, startIndex: number): number {
  let depth = 0;
  for (let i = startIndex; i < value.length; i += 1) {
    if (value[i] === '（') depth += 1;
    else if (value[i] === '）') {
      depth -= 1;
      if (depth === 0) return i;
    }
  }
  return -1;
}

/** Split prose text into plain runs and `（译注：...）` inline annotations. */
export function splitTranslatorNotes(value: string): TranslatorNoteSegment[] {
  const segments: TranslatorNoteSegment[] = [];
  let cursor = 0;
  let searchFrom = 0;

  while (searchFrom < value.length) {
    const start = value.indexOf(NOTE_PREFIX, searchFrom);
    if (start === -1) break;

    const end = findClosingParen(value, start);
    if (end === -1) break;

    // 保留空括号字面量，避免把误输入的 `（译注：）` 吞成空节点
    if (end <= start + NOTE_PREFIX.length) {
      searchFrom = end + 1;
      continue;
    }

    if (start > cursor) {
      segments.push({ type: 'text', value: value.slice(cursor, start) });
    }
    segments.push({ type: 'note', value: value.slice(start, end + 1) });
    cursor = end + 1;
    searchFrom = cursor;
  }

  if (cursor < value.length) {
    segments.push({ type: 'text', value: value.slice(cursor) });
  }
  if (!segments.length) {
    segments.push({ type: 'text', value });
  }
  return segments;
}

const CAPTION_PREFIX = '（图注：';
const CAPTION_SUFFIX = '）';

/** Check whether a full paragraph text represents an image caption `（图注：...）`. */
export function isCaptionText(text: string): boolean {
  const trimmed = text.trim();
  return (
    trimmed.startsWith(CAPTION_PREFIX) &&
    trimmed.endsWith(CAPTION_SUFFIX) &&
    trimmed.length > CAPTION_PREFIX.length + CAPTION_SUFFIX.length
  );
}

/** Strip leading `（图注：` from the opening text node of a caption paragraph. */
export function stripCaptionPrefix(value: string): string {
  const leadingSpaces = value.length - value.trimStart().length;
  const trimmedStart = value.slice(leadingSpaces);
  if (!trimmedStart.startsWith(CAPTION_PREFIX)) return value;
  return value.slice(0, leadingSpaces) + trimmedStart.slice(CAPTION_PREFIX.length);
}

/** Strip trailing `）` from the closing text node of a caption paragraph. */
export function stripCaptionSuffix(value: string): string {
  const trimmedEnd = value.trimEnd();
  if (!trimmedEnd.endsWith(CAPTION_SUFFIX)) return value;
  const trailingSpaces = value.slice(trimmedEnd.length);
  return trimmedEnd.slice(0, -CAPTION_SUFFIX.length) + trailingSpaces;
}
