import { describe, expect, it } from "vitest";
import { createActorCache } from "@/lib/actor-cache";

describe("actor cache", () => {
  it("returns a cached value until it expires", () => {
    let now = 0;
    const cache = createActorCache<string>(30_000, () => now);
    cache.set("U1", "admin");
    now = 29_000;
    expect(cache.get("U1")).toBe("admin");
    now = 30_001;
    expect(cache.get("U1")).toBeUndefined();
  });
  it("forgets everything after a member change", () => {
    const cache = createActorCache<string>(30_000, () => 0);
    cache.set("U1", "admin");
    cache.clear();
    expect(cache.get("U1")).toBeUndefined();
  });
});
