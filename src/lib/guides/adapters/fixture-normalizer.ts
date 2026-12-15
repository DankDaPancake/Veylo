import type {
  GuideNormalizationAdapter,
  GuideNormalizationRequest,
  GuideNormalizationResult,
  GuideUncertaintyFlag,
  StructuredGuideFact,
} from "../types.ts";
import {
  formatContractLocationLabel,
  formatFactGuidance,
  loadPa5ContractFixture,
  type Pa5SharedDataContract,
} from "./contract-fixture.ts";

function stripHubPrefix(noteId: string): string {
  const idx = noteId.indexOf("::");
  return idx === -1 ? noteId : noteId.slice(idx + 2);
}

function toMissingFlags(fields: readonly string[]): GuideUncertaintyFlag[] {
  return fields.map((field) => ({
    field,
    kind: "missing" as const,
    sourceExcerpt: null,
  }));
}

function extractGroundedDraft(request: GuideNormalizationRequest): {
  facts: StructuredGuideFact[];
  uncertainty: string[];
  guidance: string;
} {
  const sentences = request.rawText
    .split(/(?<=[.!?;\n])\s+/)
    .map((part) => part.trim())
    .filter(Boolean);

  const facts: StructuredGuideFact[] = [];
  const lower = request.rawText.toLowerCase();

  const findExcerpt = (patterns: readonly string[]): string | null => {
    for (const sentence of sentences) {
      const sentenceLower = sentence.toLowerCase();
      if (patterns.some((token) => sentenceLower.includes(token))) {
        return sentence;
      }
    }
    return null;
  };

  const entranceExcerpt = findExcerpt(["cổng", "lối vào", "cửa", "gate", "entrance", "alley", "hẻm"]);
  if (entranceExcerpt) facts.push({ field: "entrance", sourceExcerpt: entranceExcerpt });

  const parkingExcerpt = findExcerpt(["gửi xe", "bãi", "đậu xe", "đỗ xe", "hầm", "parking"]);
  if (parkingExcerpt) facts.push({ field: "parking", sourceExcerpt: parkingExcerpt });

  const receptionExcerpt = findExcerpt(["lễ tân", "bảo vệ", "sảnh", "thang máy", "reception", "security", "lobby"]);
  if (receptionExcerpt) facts.push({ field: "reception", sourceExcerpt: receptionExcerpt });

  if (facts.length === 0) {
    facts.push({ field: "access", sourceExcerpt: request.rawText });
  }

  const uncertainty: string[] = [];
  if (!entranceExcerpt && !lower.includes("cổng") && !lower.includes("entrance")) {
    uncertainty.push("entrance");
  }
  if (!parkingExcerpt && !lower.includes("xe") && !lower.includes("parking")) {
    uncertainty.push("parking");
  }
  if (!receptionExcerpt && !lower.includes("lễ tân") && !lower.includes("reception") && !lower.includes("bảo vệ")) {
    uncertainty.push("reception");
  }

  const guidance = facts.map((item) => item.sourceExcerpt).join(" ");
  return { facts, uncertainty, guidance: guidance || request.rawText };
}

export function createFixtureNormalizationAdapter(options?: {
  contract?: Pa5SharedDataContract;
}): GuideNormalizationAdapter {
  const contract = options?.contract ?? loadPa5ContractFixture();

  return {
    name: "fixture-f07-adapter",
    mode: "fixture",

    async normalize(request: GuideNormalizationRequest): Promise<GuideNormalizationResult> {
      if (request.signal?.aborted) {
        return {
          outcome: "cancelled",
          errorCode: "CANCELLED",
          elapsedMs: 0,
          mode: "fixture",
          draft: null,
          manualFallback: true,
          publicationChanged: false,
          errorMessage: "Fixture normalization was cancelled; raw note preserved for manual drafting.",
        };
      }
      if (request.simulateOutcome === "timeout") {
        return {
          outcome: "timeout",
          errorCode: "TIMEOUT",
          elapsedMs: 0,
          mode: "fixture",
          draft: null,
          manualFallback: true,
          publicationChanged: false,
          errorMessage: "Fixture normalization timed out at 20s budget; raw note preserved for manual drafting.",
        };
      }

      const baseNoteId = stripHubPrefix(request.noteId);
      const contractPrep =
        !request.simulateOutcome
          ? contract.preparations.find((item) => item.noteId === baseNoteId)
          : undefined;

      if (contractPrep) {
        if (contractPrep.outcome === "timeout" || !contractPrep.draft) {
          return {
            outcome: "timeout",
            errorCode: "TIMEOUT",
            elapsedMs: 0,
            mode: "fixture",
            draft: null,
            manualFallback: true,
            publicationChanged: false,
            errorMessage: "Contract fixture simulated a preparation timeout; raw note preserved for manual drafting.",
          };
        }

        const label = formatContractLocationLabel(request.addressKey);
        return {
          outcome: contractPrep.outcome,
          errorCode: null,
          elapsedMs: 0,
          mode: "fixture",
          draft: {
            visibility: contractPrep.draft.visibility,
            title: `${label} Access Guide`,
            guidance: formatFactGuidance(contractPrep.draft.facts),
            facts: structuredClone(contractPrep.draft.facts),
            uncertainty: [...contractPrep.draft.uncertainty],
            uncertaintyFlags: toMissingFlags(contractPrep.draft.uncertainty),
          },
          manualFallback: contractPrep.expected.manualFallback,
          publicationChanged: false,
          errorMessage: null,
        };
      }

      const extracted = extractGroundedDraft(request);
      let uncertainty = [...extracted.uncertainty];
      if (request.simulateOutcome === "success") {
        uncertainty = [];
      } else if (request.simulateOutcome === "missing-fact" && uncertainty.length === 0) {
        uncertainty = ["parking"];
      }

      const outcome = uncertainty.length > 0 ? "missing-fact" : "success";
      const titleBase = request.location.trim() || formatContractLocationLabel(request.addressKey);

      return {
        outcome,
        errorCode: null,
        elapsedMs: 0,
        mode: "fixture",
        draft: {
          visibility: "dispatcher-review",
          title: `${titleBase} Access Guide`,
          guidance: extracted.guidance,
          facts: extracted.facts,
          uncertainty,
          uncertaintyFlags: toMissingFlags(uncertainty),
        },
        manualFallback: false,
        publicationChanged: false,
        errorMessage: null,
      };
    },
  };
}
