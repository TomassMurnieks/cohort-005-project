import { z } from "zod";

export const MAX_NOTE_LENGTH = 2000;

export const NOTE_TOO_LONG = `A note must be ${MAX_NOTE_LENGTH.toLocaleString("en")} characters or fewer.`;

/** A Note body as it arrives from the note box: plain text, trimmed, capped. */
export const noteBodySchema = z
  .string()
  .trim()
  .max(MAX_NOTE_LENGTH, NOTE_TOO_LONG);
