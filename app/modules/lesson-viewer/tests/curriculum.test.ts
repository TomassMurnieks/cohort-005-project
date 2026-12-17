import { describe, it, expect } from "vitest";
import { flattenCourseLessons } from "../index";

describe("flattenCourseLessons", () => {
  it("lists every lesson in module order, tagged with its module", () => {
    const flat = flattenCourseLessons({
      modules: [
        {
          id: 10,
          title: "Basics",
          lessons: [
            { id: 1, title: "Intro", moduleId: 10 },
            { id: 2, title: "Setup", moduleId: 10 },
          ],
        },
        {
          id: 20,
          title: "Charts",
          lessons: [{ id: 3, title: "Bars", moduleId: 20 }],
        },
      ],
    });

    expect(flat).toEqual([
      { id: 1, title: "Intro", moduleId: 10, moduleTitle: "Basics" },
      { id: 2, title: "Setup", moduleId: 10, moduleTitle: "Basics" },
      { id: 3, title: "Bars", moduleId: 20, moduleTitle: "Charts" },
    ]);
  });

  it("skips modules that have no lessons", () => {
    expect(
      flattenCourseLessons({
        modules: [{ id: 1, title: "Empty", lessons: [] }],
      })
    ).toEqual([]);
  });
});
