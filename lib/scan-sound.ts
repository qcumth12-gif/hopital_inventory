/**
 * Beeps for scanning and finished actions, shared by the whole app.
 *
 * Phones only let a page play sound after a tap, so the audio is switched on by the first tap or
 * key press anywhere (tapping "สแกน" in the menu is enough) and stays on across pages. The scan
 * page opens its camera without any tap, so it relies on this.
 */
type AudioContextClass = typeof AudioContext;

let audio: AudioContext | null = null;
let listening = false;

function context(): AudioContext | null {
  if (audio) return audio;
  if (typeof window === "undefined") return null;
  const Context: AudioContextClass | undefined =
    window.AudioContext ?? (window as unknown as { webkitAudioContext?: AudioContextClass }).webkitAudioContext;
  if (!Context) return null;
  try {
    audio = new Context();
  } catch {
    return null;
  }
  return audio;
}

/** Switches the sound on; call inside a tap or key handler. */
export function unlockScanSound() {
  const ctx = context();
  if (ctx && ctx.state !== "running") void ctx.resume().catch(() => {});
}

/** Switches the sound on at the first tap or key press anywhere, and again after the phone pauses it. */
export function listenForSoundUnlock() {
  if (listening || typeof document === "undefined") return;
  listening = true;
  for (const type of ["pointerdown", "touchend", "keydown"]) {
    document.addEventListener(type, unlockScanSound, { capture: true, passive: true });
  }
}

/** One short high beep: a barcode was read. Phones that can vibrate also buzz briefly. */
export function playScanTone() {
  tone(1800, 0, "square");
  try { navigator.vibrate?.(40); } catch { /* not supported */ }
}

/** Two rising notes: an action finished. */
export function playSuccessTone() {
  tone(880, 0);
  tone(1320, 0.12);
}

function tone(frequency: number, delay: number, type: OscillatorType = "sine") {
  const ctx = context();
  if (!ctx) return;
  // Browsers that allow it once the page has been used (most Android phones) resume here without a tap.
  if (ctx.state !== "running") {
    void ctx.resume().then(() => { if (ctx.state === "running") play(ctx, frequency, delay, type); }).catch(() => {});
    return;
  }
  play(ctx, frequency, delay, type);
}

function play(ctx: AudioContext, frequency: number, delay: number, type: OscillatorType) {
  const osc = ctx.createOscillator();
  const volume = ctx.createGain();
  const start = ctx.currentTime + delay;
  osc.type = type;
  osc.frequency.setValueAtTime(frequency, start);
  volume.gain.setValueAtTime(0, start);
  volume.gain.linearRampToValueAtTime(0.18, start + 0.008);
  volume.gain.exponentialRampToValueAtTime(0.001, start + 0.12);
  osc.connect(volume);
  volume.connect(ctx.destination);
  osc.onended = () => { osc.disconnect(); volume.disconnect(); };
  osc.start(start);
  osc.stop(start + 0.13);
}
