import type { GuideDraft, GuideUncertaintyFlag, GuideUncertaintyKind, LocationRawNote } from "./types.ts";

export type EditableUncertaintyFlag = {
  field: string;
  kind: GuideUncertaintyKind;
  sourceExcerpt: string;
};

export type UpdateDraftPatchPayload = {
  expectedRevision: number;
  title?: string;
  guidance?: string;
  uncertaintyFlags?: GuideUncertaintyFlag[];
};

export function buildInitialManualDraftInputs(note: Pick<LocationRawNote, "location">): {
  title: string;
  guidance: string;
  uncertaintyFlags: GuideUncertaintyFlag[];
} {
  return {
    title: `${note.location} Access Guide`,
    guidance: "",
    uncertaintyFlags: [],
  };
}

export function cloneEditableUncertaintyFlags(flags: readonly GuideUncertaintyFlag[]): EditableUncertaintyFlag[] {
  return flags.map((flag) => ({
    field: flag.field,
    kind: flag.kind,
    sourceExcerpt: flag.sourceExcerpt ?? "",
  }));
}

export function toNormalizedUncertaintyFlags(rows: readonly EditableUncertaintyFlag[]): GuideUncertaintyFlag[] {
  const out: GuideUncertaintyFlag[] = [];
  for (const row of rows) {
    const field = row.field.trim();
    const excerpt = row.sourceExcerpt.trim();
    if (!field && !excerpt) continue;
    out.push({
      field,
      kind: row.kind,
      sourceExcerpt: excerpt || null,
    });
  }
  return out;
}

export function areUncertaintyFlagsEqual(
  a: readonly GuideUncertaintyFlag[],
  b: readonly GuideUncertaintyFlag[],
): boolean {
  if (a.length !== b.length) return false;
  for (let idx = 0; idx < a.length; idx += 1) {
    const left = a[idx];
    const right = b[idx];
    if (
      left.field.trim() !== right.field.trim() ||
      left.kind !== right.kind ||
      (left.sourceExcerpt?.trim() || null) !== (right.sourceExcerpt?.trim() || null)
    ) {
      return false;
    }
  }
  return true;
}

export function hasDraftEditorChanges(
  draft: Pick<GuideDraft, "title" | "guidance" | "uncertaintyFlags">,
  editor: {
    title: string;
    guidance: string;
    uncertaintyFlags: readonly EditableUncertaintyFlag[];
  },
): boolean {
  const nextFlags = toNormalizedUncertaintyFlags(editor.uncertaintyFlags);
  return (
    editor.title !== draft.title ||
    editor.guidance !== draft.guidance ||
    !areUncertaintyFlagsEqual(draft.uncertaintyFlags, nextFlags)
  );
}

export function buildUpdateDraftPatchPayload(
  draft: Pick<GuideDraft, "revision" | "title" | "guidance" | "uncertaintyFlags">,
  editor: {
    title: string;
    guidance: string;
    uncertaintyFlags: readonly EditableUncertaintyFlag[];
  },
): UpdateDraftPatchPayload {
  const payload: UpdateDraftPatchPayload = {
    expectedRevision: draft.revision,
  };
  if (editor.title !== draft.title) {
    payload.title = editor.title;
  }
  if (editor.guidance !== draft.guidance) {
    payload.guidance = editor.guidance;
  }
  const nextFlags = toNormalizedUncertaintyFlags(editor.uncertaintyFlags);
  if (!areUncertaintyFlagsEqual(draft.uncertaintyFlags, nextFlags)) {
    payload.uncertaintyFlags = nextFlags;
  }
  return payload;
}
