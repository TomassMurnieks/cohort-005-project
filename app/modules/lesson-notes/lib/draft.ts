export type NoteDraft = {
  /** e.g. "120 / 2,000" — shown under the box, like the comment counter. */
  counter: string;
  tooLong: boolean;
  /** The draft differs from what is saved. */
  dirty: boolean;
  canSave: boolean;
};

export function describeDraft(
  draft: string,
  savedBody: string,
  maxLength: number
): NoteDraft {
  const tooLong = draft.length > maxLength;
  const dirty = draft !== savedBody;
  const empty = draft.trim().length === 0;

  return {
    counter: `${draft.length.toLocaleString("en")} / ${maxLength.toLocaleString("en")}`,
    tooLong,
    dirty,
    // The save-note action rejects an empty body, so the button does too.
    canSave: dirty && !tooLong && !empty,
  };
}
