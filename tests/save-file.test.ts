import { afterEach, describe, expect, it, vi } from "vitest";
import { saveFile } from "@/lib/save-file";

const url = "data:image/png;base64,iVBORw0KGgo=";
const stubFetch = () => vi.stubGlobal("fetch", vi.fn(async () => ({ blob: async () => new Blob(["x"], { type: "image/png" }) })));
const touch = (coarse: boolean) => vi.stubGlobal("matchMedia", vi.fn(() => ({ matches: coarse })));

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("saveFile", () => {
  it("opens the share sheet on a phone", async () => {
    stubFetch(); touch(true);
    const share = vi.fn(async () => {});
    Object.assign(navigator, { canShare: () => true, share });
    expect(await saveFile(url, "885.png")).toBe("shared");
    expect((share.mock.calls[0] as unknown as [{ files: File[] }])[0].files[0].name).toBe("885.png");
  });

  it("downloads on a computer", async () => {
    stubFetch(); touch(false);
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    expect(await saveFile(url, "885.png")).toBe("downloaded");
    expect(click).toHaveBeenCalled();
  });
});
