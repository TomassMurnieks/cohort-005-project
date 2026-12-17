import { describe, it, expect } from "vitest";
import { MAX_NOTE_LENGTH } from "~/lib/notes";
import { describeNoteDraft } from "../index";

describe("describeNoteDraft", () => {
  it("counts characters against the note limit by default", () => {
    expect(describeNoteDraft("hello", null).counter).toBe(
      `5 / ${MAX_NOTE_LENGTH.toLocaleString("en")}`
    );
  });

  it("formats large numbers with thousands separators", () => {
    expect(describeNoteDraft("a".repeat(1500), null, 2000).counter).toBe(
      "1,500 / 2,000"
    );
  });

  it("allows saving new text within the limit", () => {
    const draft = describeNoteDraft("my note", null, 10);
    expect(draft).toMatchObject({ dirty: true, tooLong: false, canSave: true });
  });

  it("allows saving at exactly the limit", () => {
    const draft = describeNoteDraft("a".repeat(10), null, 10);
    expect(draft.tooLong).toBe(false);
    expect(draft.canSave).toBe(true);
  });

  it("blocks saving one character over the limit", () => {
    const draft = describeNoteDraft("a".repeat(11), null, 10);
    expect(draft.tooLong).toBe(true);
    expect(draft.canSave).toBe(false);
  });

  it("blocks saving when nothing changed since the last save", () => {
    const draft = describeNoteDraft("saved", "saved", 10);
    expect(draft.dirty).toBe(false);
    expect(draft.canSave).toBe(false);
  });

  it("marks an edit to a saved note as dirty", () => {
    const draft = describeNoteDraft("saved!", "saved", 10);
    expect(draft.dirty).toBe(true);
    expect(draft.canSave).toBe(true);
  });

  it("blocks saving a blank draft, which the action would reject", () => {
    const draft = describeNoteDraft("   ", null, 10);
    expect(draft.dirty).toBe(true);
    expect(draft.canSave).toBe(false);
  });

  it("treats a missing note as an empty saved body", () => {
    expect(describeNoteDraft("", undefined, 10).dirty).toBe(false);
  });
});
