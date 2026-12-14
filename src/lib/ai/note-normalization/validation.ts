import { hasInternalInstruction } from './internal-instruction-context.ts';
import { parseStrictJson } from './strict-json.ts';
import type {
  DraftFact,
  NormalizationInput,
  NoteField,
  StructuredDraft,
  UncertaintyFlag,
} from './types.ts';

const fields = new Set<NoteField>(['entrance', 'parking', 'access', 'other']);
const sentenceBoundary = /[.!?\n。！？]/u;
const contextCue = /(?:không|chưa|đừng|tránh|cấm|khỏi|never|don't|do not|có lẽ|có thể|hình như|nghe nói|nghe bảo|theo|bảo vệ nói|mình nghĩ|mình nhớ|không chắc|chưa chắc|không rõ|chưa rõ|không biết|chưa biết|nhưng|trái lại|còn)/iu;
const unknownCondition = /(?:không rõ|không biết|chưa rõ|chưa biết|không chắc|chưa xác định)/iu;
const conditionQuestion = /(?:\?|(?:^|[\s,])liệu[^,;；]*(?:hay không|không)(?=\s*[.!?]?$)|(?:^|[\s,])có(?!\s+thể\b)[^,;；]*\s+(?:hay )?không(?:\s+(?:thì\s+)?(?:không rõ|không biết|chưa rõ|chưa biết|không chắc))?(?=\s*[.!?]?$))/iu;
const ambiguityCue = /(?:có lẽ|có thể(?!\s+(?:đi|vào|ra|gửi|đậu|dùng|sử dụng|rẽ|lên|xuống)(?=$|[^\p{L}\p{M}\p{N}_]))|hình như|nghe nói|nghe bảo|mình nghĩ|mình nhớ|không chắc|chưa chắc|không rõ|chưa rõ|không biết|chưa biết|không nhớ|chưa xác nhận|lờ mờ|chưa xác định|\b(?:hay|hoặc)\b[^.!?\n]*\?)/iu;
const wordCharacter = /[\p{L}\p{N}\p{M}_]/u;
// Require ambiguity metadata for the bounded reported-source forms below.
// Directions such as “Theo lối bên phải” are not reports merely because of “theo”.
const reportedSource = /^(?:[“"'‘(\[]\s*)?theo\s+(?:lễ tân|bảo vệ|nhân viên|người trực|người dân|chủ nhà|quản lý)(?=$|[^\p{L}\p{M}\p{N}_])/iu;

export function hasValidInput(input: unknown): input is NormalizationInput {
  if (!isRecord(input) || !isRecord(input.source)) return false;
  const { noteId, hubId, addressKey, rawText } = input.source;
  return [noteId, hubId, addressKey].every(
    (value) => typeof value === 'string' && value.trim().length > 0,
  ) && [rawText, input.sanitizedText].every((value) => {
    if (typeof value !== 'string') return false;
    const length = value.trim().length;
    return length >= 1 && length <= 500;
  });
}

export function isLoopbackChatEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    const host = url.hostname.toLowerCase().replace(/^\[|\]$/gu, '');
    return url.protocol === 'http:' &&
      (host === '127.0.0.1' || host === 'localhost' || host === '::1') &&
      !url.username && !url.password && url.pathname === '/v1/chat/completions';
  } catch {
    return false;
  }
}

export function isOpenRouterChatEndpoint(endpoint: string): boolean {
  try {
    const url = new URL(endpoint);
    return url.protocol === 'https:' &&
      url.hostname.toLowerCase() === 'openrouter.ai' &&
      !url.port && !url.username && !url.password &&
      !url.search && !url.hash &&
      url.pathname === '/api/v1/chat/completions';
  } catch {
    return false;
  }
}

export function isAllowedChatEndpoint(endpoint: string): boolean {
  return isLoopbackChatEndpoint(endpoint) || isOpenRouterChatEndpoint(endpoint);
}

export function parseModelDraft(json: string, sourceText: string): StructuredDraft | null {
  return diagnoseModelDraft(json, sourceText).draft;
}

type Diagnostic = { draft: StructuredDraft | null; rejectReason: string | null; itemIndex: number | null };

export function diagnoseModelDraft(json: string, sourceText: string): Diagnostic {
  const reject = (rejectReason: string, itemIndex: number | null = null): Diagnostic => ({ draft: null, rejectReason, itemIndex });
  let value: unknown;
  try {
    value = parseStrictJson(json);
  } catch {
    return reject('invalid_json');
  }
  if (!isRecord(value) || !hasExactKeys(value, ['facts', 'uncertainty']) ||
    !Array.isArray(value.facts) || !Array.isArray(value.uncertainty)) return reject('draft_shape');

  const facts: DraftFact[] = [];
  const uncertainty: UncertaintyFlag[] = [];
  for (const [index, candidate] of value.facts.entries()) {
    if (!isRecord(candidate) || !hasExactKeys(candidate, ['field', 'sourceExcerpt']) ||
      !isField(candidate.field) || typeof candidate.sourceExcerpt !== 'string' ||
      !/[\p{L}\p{N}]/u.test(candidate.sourceExcerpt)) return reject('fact_shape', index);
    if (!sourceText.includes(candidate.sourceExcerpt)) return reject('fact_not_grounded', index);
    let contextReason = 'context_unavailable';
    const sourceExcerpt = recoverSourceContext(candidate.sourceExcerpt, sourceText, false, (reason) => { contextReason = reason; });
    if (sourceExcerpt === null) return reject(contextReason, index);
    if (isUnknownConditionQuestion(sourceExcerpt)) return reject('fact_unknown_question', index);
    if (!facts.some((fact) => fact.field === candidate.field && fact.sourceExcerpt === sourceExcerpt)) {
      facts.push({ field: candidate.field, sourceExcerpt });
    }
  }
  for (const [index, candidate] of value.uncertainty.entries()) {
    if (!isRecord(candidate) || !hasExactKeys(candidate, ['field', 'kind', 'sourceExcerpt']) ||
      !isField(candidate.field) ||
      (candidate.kind !== 'missing' && candidate.kind !== 'ambiguous')) return reject('uncertainty_shape', index);
    if (candidate.kind === 'missing') {
      if (candidate.sourceExcerpt !== null) return reject('missing_excerpt', index);
    } else if (typeof candidate.sourceExcerpt !== 'string' ||
      !/[\p{L}\p{N}]/u.test(candidate.sourceExcerpt)) return reject('ambiguity_excerpt_shape', index);
    let contextReason = 'context_unavailable';
    const sourceExcerpt = candidate.kind === 'ambiguous'
      ? recoverSourceContext(candidate.sourceExcerpt as string, sourceText, true, (reason) => { contextReason = reason; })
      : null;
    if (candidate.kind === 'ambiguous' && sourceExcerpt === null) return reject(contextReason, index);
    if (!uncertainty.some((flag) => flag.field === candidate.field &&
      flag.kind === candidate.kind && flag.sourceExcerpt === sourceExcerpt)) {
      uncertainty.push({ field: candidate.field, kind: candidate.kind, sourceExcerpt });
    }
  }

  // Reject contradictory field metadata; never hide a source fact to make a missing flag fit.
  for (const field of fields) {
    const hasFact = facts.some((fact) => fact.field === field);
    const hasMissing = uncertainty.some((flag) => flag.field === field && flag.kind === 'missing');
    const hasAmbiguous = uncertainty.some((flag) => flag.field === field && flag.kind === 'ambiguous');
    if ((hasFact && hasMissing) || (hasMissing && hasAmbiguous)) return reject('contradictory_metadata');
    if (!hasFact && (field === 'entrance' || field === 'parking') &&
      !uncertainty.some((flag) => flag.field === field)) {
      uncertainty.push({ field, kind: 'missing', sourceExcerpt: null });
    }
  }

  for (const [index, fact] of facts.entries()) {
    if ((ambiguityCue.test(fact.sourceExcerpt) || reportedSource.test(fact.sourceExcerpt.trimStart())) && !uncertainty.some((flag) =>
      flag.field === fact.field && flag.kind === 'ambiguous' && flag.sourceExcerpt !== null &&
      (flag.sourceExcerpt.includes(fact.sourceExcerpt) || fact.sourceExcerpt.includes(flag.sourceExcerpt)))) {
      return reject('unflagged_ambiguity', index);
    }
  }

  return { draft: { visibility: 'dispatcher-review', facts, uncertainty }, rejectReason: null, itemIndex: null };
}

/** Accept only exact source text, restoring nearby qualifiers from its literal source slice. */
function recoverSourceContext(excerpt: string, sourceText: string, includeFullSentence = false, reportReason: (reason: string) => void = () => {}): string | null {
  const contexts: string[] = [];
  const owningClauses: string[] = [];
  let start = sourceText.indexOf(excerpt);
  let splitToken = false;
  while (start !== -1) {
    const end = start + excerpt.length;
    if (!isWholeTokenSpan(sourceText, start, end)) {
      splitToken = true;
      start = sourceText.indexOf(excerpt, start + 1);
      continue;
    }
    // Inspect every source clause touched by the excerpt, including a partially
    // selected last clause after a sentence or semicolon boundary.
    const instructionBoundary = /[.!?\n。！？;；]/u;
    const touched = sourceText.slice(
      boundaryBefore(sourceText, start, instructionBoundary),
      boundaryAfter(sourceText, end, instructionBoundary),
    );
    if (hasInternalInstruction(touched)) { reportReason('instruction_context'); return null; }
    const sentenceStart = boundaryBefore(sourceText, start, sentenceBoundary);
    const sentenceEnd = boundaryAfter(sourceText, end, sentenceBoundary);
    const sentence = sourceText.slice(sentenceStart, sentenceEnd);
    const relativeStart = start - sentenceStart;
    const relativeEnd = end - sentenceStart;
    const commandClause = sentence.slice(
      boundaryBefore(sentence, relativeStart, /[;；]/u),
      boundaryAfter(sentence, relativeEnd, /[;；]/u),
    );
    if (hasInternalInstruction(commandClause) || hasInternalInstruction(excerpt)) { reportReason('instruction_context'); return null; }
    const clauseStart = boundaryBefore(sentence, relativeStart, /[;；]/u);
    const clauseEnd = boundaryAfter(sentence, relativeEnd, /[;；]/u);
    const clause = sentence.slice(clauseStart, clauseEnd);
    owningClauses.push(clause.trim());
    const before = sentence.slice(clauseStart, relativeStart);
    const after = sentence.slice(relativeEnd, clauseEnd);
    const contextWasDropped = contextCue.test(before) || contextCue.test(after);
    const adjacent = adjacentContrastContext(sentence, clauseStart, clauseEnd);
    if (/[;；]/u.test(excerpt) && contextWasDropped) { reportReason('context_unavailable'); return null; }
    const recovered = (includeFullSentence || contextWasDropped || adjacent !== clause) && !/[;；]/u.test(excerpt)
      ? adjacent
      : excerpt;
    if (hasInternalInstruction(recovered)) { reportReason('instruction_context'); return null; }
    contexts.push(recovered);
    start = sourceText.indexOf(excerpt, start + 1);
  }
  if (contexts.length === 0) { reportReason(splitToken ? 'token_boundary' : 'excerpt_not_grounded'); return null; }
  if (!contexts.every((context) => context === contexts[0]) ||
    !owningClauses.every((clause) => clause === owningClauses[0])) { reportReason('conflicting_context'); return null; }
  return contexts[0];
}

function isWholeTokenSpan(text: string, start: number, end: number): boolean {
  const splitsPair = (index: number): boolean => index > 0 && index < text.length &&
    /[\uDC00-\uDFFF]/u.test(text[index]) && /[\uD800-\uDBFF]/u.test(text[index - 1]);
  if (splitsPair(start) || splitsPair(end)) return false;
  const before = [...text.slice(0, start)].at(-1) ?? '';
  const first = [...text.slice(start, end)][0] ?? '';
  const last = [...text.slice(start, end)].at(-1) ?? '';
  const after = [...text.slice(end)][0] ?? '';
  return !(wordCharacter.test(before) && wordCharacter.test(first)) &&
    !(wordCharacter.test(last) && wordCharacter.test(after));
}

function adjacentContrastContext(sentence: string, clauseStart: number, clauseEnd: number): string {
  const contrast = /^(?:nhưng|trái lại)(?=$|[^\p{L}\p{M}\p{N}_])/iu;
  let start = clauseStart;
  let end = clauseEnd;
  // Only edges directly incident to this clause can contribute context.
  if (clauseStart > 0 && contrast.test(sentence.slice(clauseStart, clauseEnd).trimStart())) {
    start = boundaryBefore(sentence, clauseStart - 1, /[;；]/u);
  }
  if (clauseEnd < sentence.length) {
    const remainder = sentence.slice(clauseEnd);
    const separator = remainder.search(/[;；]/u);
    const nextEnd = separator < 0 ? sentence.length : clauseEnd + separator + 1;
    if (contrast.test(sentence.slice(clauseEnd, nextEnd).trimStart())) end = nextEnd;
  }
  return sentence.slice(start, end);
}

function boundaryBefore(text: string, index: number, boundary: RegExp): number {
  for (let cursor = index - 1; cursor >= 0; cursor--) {
    if (boundary.test(text[cursor])) return cursor + 1;
  }
  return 0;
}

function boundaryAfter(text: string, index: number, boundary: RegExp): number {
  if (index > 0 && boundary.test(text[index - 1])) return index;
  for (let cursor = index; cursor < text.length; cursor++) {
    if (boundary.test(text[cursor])) return cursor + 1;
  }
  return text.length;
}

function isField(value: unknown): value is NoteField {
  return typeof value === 'string' && fields.has(value as NoteField);
}

function isUnknownConditionQuestion(text: string): boolean {
  if (!unknownCondition.test(text) || !conditionQuestion.test(text)) return false;
  // A trailing unknown-condition question must not erase a separate observation.
  return !text.split(/[,;；]/u).some((clause) => /[\p{L}\p{N}]/u.test(clause) &&
    !unknownCondition.test(clause) && !conditionQuestion.test(clause));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, expected: string[]): boolean {
  const keys = Object.keys(value);
  return keys.length === expected.length && expected.every((key) => Object.hasOwn(value, key));
}
