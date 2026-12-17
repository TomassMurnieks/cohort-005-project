import { MAX_NOTE_LENGTH } from "~/lib/notes";
import { describeDraft, type NoteDraft } from "./lib/draft";

export type { NoteDraft };

/**
 * What the lesson note editor shows for the text in its box: the character
 * counter, whether the text is over the limit, and whether Save is allowed.
 */
export function describeNoteDraft(
  draft: string,
  savedBody: string | null | undefined,
  maxLength: number = MAX_NOTE_LENGTH
): NoteDraft {
  return describeDraft(draft, savedBody ?? "", maxLength);
}
