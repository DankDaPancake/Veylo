import { normalizeNote as defaultNormalizeNote } from "../../ai/note-normalization/index.ts";
import { OPENROUTER_CHAT_ENDPOINT } from "../../ai/note-normalization/runtime-config.ts";
import type { NormalizationErrorCode, NormalizationOptions } from "../../ai/note-normalization/types.ts";
import type {
  GuideNormalizationAdapter,
  GuideNormalizationRequest,
  GuideNormalizationResult,
  GuidePreparationOutcome,
  GuideUncertaintyFlag,
  StructuredGuideFact,
} from "../types.ts";
import {
  MAX_GUIDANCE_LENGTH,
  MAX_NOTE_LENGTH,
  MAX_TITLE_LENGTH,
  formatUncertaintyFlag,
} from "../validation.ts";
import { formatContractLocationLabel, formatFactGuidance } from "./contract-fixture.ts";

export function sanitizeNoteForF07(rawText: string): string {
  const withoutControls = rawText.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  const trimmed = withoutControls.trim();
  if (trimmed.length <= MAX_NOTE_LENGTH) return trimmed;
  return trimmed.slice(0, MAX_NOTE_LENGTH);
}

export function mapF07ErrorCodeToOutcome(code: NormalizationErrorCode): GuidePreparationOutcome {
  switch (code) {
    case "TIMEOUT":
      return "timeout";
    case "INVALID_RESPONSE":
      return "invalid-json";
    case "INVALID_INPUT":
      return "invalid-input";
    case "PROVIDER_UNAVAILABLE":
      return "provider-unavailable";
    case "PROVIDER_ERROR":
      return "provider-error";
    case "CANCELLED":
      return "cancelled";
  }
}

function errorMessageForCode(code: NormalizationErrorCode): string {
  switch (code) {
    case "TIMEOUT":
      return "F07 normalization reached the 20s deadline; raw note preserved for manual drafting.";
    case "INVALID_RESPONSE":
      return "F07 model returned invalid or ungrounded JSON; raw note preserved for manual drafting.";
    case "INVALID_INPUT":
      return "Note failed F07 input constraints; raw note preserved for manual drafting.";
    case "PROVIDER_UNAVAILABLE":
      return "F07 model provider is unavailable or unconfigured; raw note preserved for manual drafting.";
    case "PROVIDER_ERROR":
      return "F07 model provider returned an operational error; raw note preserved for manual drafting.";
    case "CANCELLED":
      return "F07 normalization was cancelled; raw note preserved for manual drafting.";
  }
}

function boundedText(value: string, maxLength: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return trimmed.slice(0, maxLength).trimEnd();
}

function buildTitle(location: string, addressKey: string): string {
  const base = location.trim() || formatContractLocationLabel(addressKey);
  const suffix = " Access Guide";
  const maxBase = Math.max(1, MAX_TITLE_LENGTH - suffix.length);
  return `${boundedText(base, maxBase)}${suffix}`;
}

function buildGroundedGuidance(
  facts: readonly StructuredGuideFact[],
  uncertaintyFlags: readonly GuideUncertaintyFlag[],
  sanitizedText: string,
): string {
  if (facts.length > 0) {
    return boundedText(formatFactGuidance(facts), MAX_GUIDANCE_LENGTH);
  }
  const excerpts = uncertaintyFlags
    .map((item) => item.sourceExcerpt?.trim())
    .filter((item): item is string => Boolean(item));
  if (excerpts.length > 0) {
    return boundedText(`Unconfirmed source note excerpt: ${excerpts.join("; ")}`, MAX_GUIDANCE_LENGTH);
  }
  return boundedText(sanitizedText, MAX_GUIDANCE_LENGTH);
}

export type F07AdapterOptions = {
  endpoint?: string;
  apiKey?: string;
  fetchImpl?: typeof fetch;
  normalizeNoteImpl?: typeof defaultNormalizeNote;
};

export function createF07NormalizationAdapter(options?: F07AdapterOptions): GuideNormalizationAdapter {
  const endpoint = options?.endpoint?.trim() || OPENROUTER_CHAT_ENDPOINT;
  const runNormalize = options?.normalizeNoteImpl ?? defaultNormalizeNote;

  return {
    name: "booyah-50-note-normalization",
    mode: "live",

    async normalize(request: GuideNormalizationRequest): Promise<GuideNormalizationResult> {
      const sanitizedText = sanitizeNoteForF07(request.rawText);
      const normalizeOptions: NormalizationOptions = {
        endpoint,
        ...(options?.apiKey !== undefined ? { apiKey: options.apiKey } : {}),
        ...(options?.fetchImpl !== undefined ? { fetchImpl: options.fetchImpl } : {}),
        ...(request.signal !== undefined ? { signal: request.signal } : {}),
      };

      const result = await runNormalize(
        {
          source: {
            noteId: request.noteId,
            hubId: request.hubId,
            addressKey: request.addressKey,
            rawText: request.rawText,
          },
          sanitizedText,
        },
        normalizeOptions,
      );

      const elapsedMs = Math.round(result.elapsedMs);

      if (result.status === "error") {
        return {
          outcome: mapF07ErrorCodeToOutcome(result.error.code),
          errorCode: result.error.code,
          elapsedMs,
          mode: "live",
          draft: null,
          manualFallback: true,
          publicationChanged: false,
          errorMessage: errorMessageForCode(result.error.code),
        };
      }

      const facts: StructuredGuideFact[] = result.draft.facts.map((item) => ({
        field: item.field,
        sourceExcerpt: item.sourceExcerpt,
      }));
      const uncertaintyFlags: GuideUncertaintyFlag[] = result.draft.uncertainty.map((item) => ({
        field: item.field,
        kind: item.kind,
        sourceExcerpt: item.sourceExcerpt?.trim() ? item.sourceExcerpt.trim() : null,
      }));

      return {
        outcome: uncertaintyFlags.length > 0 ? "missing-fact" : "success",
        errorCode: null,
        elapsedMs,
        mode: "live",
        draft: {
          visibility: result.draft.visibility,
          title: buildTitle(request.location, request.addressKey),
          guidance: buildGroundedGuidance(facts, uncertaintyFlags, sanitizedText),
          facts,
          uncertainty: uncertaintyFlags.map(formatUncertaintyFlag),
          uncertaintyFlags,
        },
        manualFallback: false,
        publicationChanged: false,
        errorMessage: null,
      };
    },
  };
}
