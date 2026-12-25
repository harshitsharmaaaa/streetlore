import { describe, expect, it } from "vitest";
import { canViewStory } from "./queries";

describe("canViewStory", () => {
  const base = { visibility: "private", shareToken: "tok-123" };

  it("allows public stories without a key", () => {
    expect(canViewStory({ visibility: "public", shareToken: null }, null)).toBe(true);
  });

  it("blocks private stories without a key", () => {
    expect(canViewStory(base, null)).toBe(false);
    expect(canViewStory(base, "wrong")).toBe(false);
  });

  it("allows private stories with the correct share token", () => {
    expect(canViewStory(base, "tok-123")).toBe(true);
  });

  it("blocks stories that have no share token even if a key is given", () => {
    expect(canViewStory({ visibility: "family", shareToken: null }, "tok-123")).toBe(false);
  });
});
