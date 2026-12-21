import { afterEach, beforeEach, vi } from "vitest";

class FakeContext {
  static made: FakeContext[] = [];
  state: AudioContextState = "suspended";
  currentTime = 0;
  destination = {};
  oscillators: { type: string; frequency: number }[] = [];
  resume = vi.fn(async () => { await null; this.state = "running"; }); // resumes a moment later, like browsers
  constructor() { FakeContext.made.push(this); }
  createOscillator() {
    const record = { type: "sine", frequency: 0 };
    this.oscillators.push(record);
    return {
      set type(value: string) { record.type = value; },
      frequency: { setValueAtTime: (value: number) => { record.frequency = value; } },
      onended: null as null | (() => void), connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(),
    };
  }
  createGain() {
    return { gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() };
  }
}

const load = () => import("@/lib/scan-sound");
const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  vi.resetModules();
  FakeContext.made = [];
  vi.stubGlobal("AudioContext", FakeContext);
});
afterEach(() => vi.unstubAllGlobals());

describe("scan sound", () => {
  it("switches the sound on at the first tap anywhere, so the scan page can beep without its own button", async () => {
    const sound = await load();
    sound.listenForSoundUnlock();
    expect(FakeContext.made).toHaveLength(0); // nothing is created before a tap
    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(FakeContext.made).toHaveLength(1);
    expect(FakeContext.made[0].resume).toHaveBeenCalled();
    await flush();
    sound.playScanTone();
    expect(FakeContext.made[0].oscillators).toEqual([{ type: "square", frequency: 1800 }]);
  });

  it("buzzes phones that can vibrate when a code is read", async () => {
    const vibrate = vi.fn();
    Object.defineProperty(navigator, "vibrate", { value: vibrate, configurable: true });
    const sound = await load();
    sound.unlockScanSound();
    await flush();
    sound.playScanTone();
    expect(vibrate).toHaveBeenCalledWith(40);
  });

  it("tries to resume a paused sound before beeping and beeps once allowed", async () => {
    const sound = await load();
    sound.unlockScanSound();
    const ctx = FakeContext.made[0];
    ctx.state = "suspended"; // e.g. the phone paused it in the background
    sound.playSuccessTone();
    expect(ctx.oscillators).toHaveLength(0);
    await flush();
    expect(ctx.oscillators.map((o) => o.frequency)).toEqual([880, 1320]);
  });

  it("stays silent without Web Audio", async () => {
    vi.stubGlobal("AudioContext", undefined);
    const sound = await load();
    expect(() => { sound.unlockScanSound(); sound.playScanTone(); }).not.toThrow();
  });
});
