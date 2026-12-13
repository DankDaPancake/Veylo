export type NoteField = 'entrance' | 'parking' | 'access' | 'other';

export interface NoteSource {
  readonly noteId: string;
  readonly hubId: string;
  readonly addressKey: string;
  readonly rawText: string;
}

export interface NormalizationInput {
  readonly source: NoteSource;
  readonly sanitizedText: string;
}

export interface DraftFact {
  readonly field: NoteField;
  readonly sourceExcerpt: string;
}

export interface UncertaintyFlag {
  readonly field: NoteField;
  readonly kind: 'missing' | 'ambiguous';
  readonly sourceExcerpt: string | null;
}

export interface StructuredDraft {
  readonly visibility: 'dispatcher-review';
  readonly facts: readonly DraftFact[];
  readonly uncertainty: readonly UncertaintyFlag[];
}

export type NormalizationErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_RESPONSE'
  | 'PROVIDER_UNAVAILABLE'
  | 'PROVIDER_ERROR'
  | 'TIMEOUT'
  | 'CANCELLED';

export type NormalizationResult = {
  readonly source: NoteSource;
  readonly elapsedMs: number;
  readonly publicationChanged: false;
} & (
  | {
      readonly status: 'draft';
      readonly draft: StructuredDraft;
      readonly manualFallback: false;
    }
  | {
      readonly status: 'error';
      readonly draft: null;
      readonly error: { readonly code: NormalizationErrorCode };
      readonly manualFallback: true;
    }
);

export interface NormalizationOptions {
  readonly endpoint: string;
  readonly apiKey?: string;
  readonly signal?: AbortSignal;
  readonly fetchImpl?: typeof fetch;
}
