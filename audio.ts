let ctx: AudioContext | null = null;
let voiceOn = true;

export function unlockAudio() {
  if (typeof window === "undefined") return;
  if (!ctx) ctx = new AudioContext();
  void ctx.resume();
}

export function tone(
  freq: number,
  dur = 0.12,
  type: OscillatorType = "sine",
  vol = 0.06,
) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.value = freq;
  o.connect(g);
  g.connect(ctx.destination);
  const t = ctx.currentTime;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.start(t);
  o.stop(t + dur);
}

export function sfxStep() {
  tone(140, 0.04, "triangle", 0.025);
}

export function sfxCorrect() {
  tone(523, 0.08);
  setTimeout(() => tone(659, 0.08), 90);
  setTimeout(() => tone(784, 0.14), 170);
}

export function sfxWrong() {
  tone(196, 0.22, "sawtooth", 0.05);
}

export function sfxKey() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.16, "triangle", 0.07), i * 80));
}

export function sfxWin() {
  [523, 659, 784, 1047, 1319].forEach((f, i) =>
    setTimeout(() => tone(f, 0.22, "triangle", 0.07), i * 110),
  );
}

export function setVoice(on: boolean) {
  voiceOn = on;
  if (!on && typeof window !== "undefined" && "speechSynthesis" in window) {
    speechSynthesis.cancel();
  }
}

export function speak(text: string) {
  if (!voiceOn || typeof window === "undefined" || !("speechSynthesis" in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "fa-IR";
  u.rate = 0.96;
  const voices = speechSynthesis.getVoices();
  const v = voices.find((x) => x.lang === "fa-IR") ?? voices.find((x) => x.lang.startsWith("fa"));
  if (v) u.voice = v;
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
