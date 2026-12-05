// Tiny synthesized sound effects (WebAudio): no asset files, no downloads. Playful on purpose.
let ctx: AudioContext | null = null;
let muted = typeof localStorage !== 'undefined' && localStorage.getItem('ds-mute') === '1';

function tone(freq: number, at: number, dur: number, type: OscillatorType = 'square', vol = 0.06, slideTo?: number): void {
  if (muted) return;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

export const sfx = {
  click: () => tone(520, 0, 0.06, 'triangle'),
  draw: () => { tone(300, 0, 0.07, 'triangle'); tone(450, 0.06, 0.07, 'triangle'); },
  boing: () => tone(180, 0, 0.35, 'sine', 0.12, 620),
  dice: () => { for (let i = 0; i < 5; i++) tone(200 + Math.random() * 300, i * 0.06, 0.05, 'square', 0.04); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.16, 'square', 0.06)),
  lose: () => { tone(400, 0, 0.5, 'sawtooth', 0.07, 90); },
  escape: () => { tone(300, 0, 0.25, 'triangle', 0.08, 900); },
  curse: () => { tone(220, 0, 0.18, 'sawtooth', 0.06); tone(165, 0.14, 0.3, 'sawtooth', 0.06, 110); },
  level: () => [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.07, 0.14, 'triangle', 0.09)),
  fanfare: () => [523, 523, 523, 698, 880, 698, 880, 1047].forEach((f, i) => tone(f, i * 0.14, 0.22, 'square', 0.07)),
};
export type Sfx = keyof typeof sfx;

export function isMuted(): boolean { return muted; }
export function toggleMute(): boolean {
  muted = !muted;
  try { localStorage.setItem('ds-mute', muted ? '1' : '0'); } catch { /* private mode */ }
  if (!muted) sfx.click();
  return muted;
}

/** Cartoon word, colour and sound for a log line, or null if it is not exciting enough. */
export function reactionFor(line: string): { word: string; kind: 'good' | 'bad' | 'neutral'; sound: Sfx } | null {
  if (/^EVENT: /.test(line)) return { word: 'EVENT!', kind: 'neutral', sound: 'boing' };
  if (/reaches Level \d+ and wins/.test(line)) return { word: 'VICTORY!', kind: 'good', sound: 'fanfare' };
  if (/ wins \d+ to \d+!/.test(line)) return { word: 'POW!', kind: 'good', sound: 'win' };
  if (/and escapes!/.test(line)) return { word: 'WHEW!', kind: 'good', sound: 'escape' };
  if (/and is caught/.test(line)) return { word: 'OOF!', kind: 'bad', sound: 'lose' };
  if (/must flee/.test(line)) return { word: 'UH-OH!', kind: 'bad', sound: 'boing' };
  if (/buys a level|Lucky Day/.test(line)) return { word: 'DING!', kind: 'good', sound: 'level' };
  if (/plays .* on /.test(line) || /opens the door: /.test(line)) return { word: 'CURSED!', kind: 'bad', sound: 'curse' };
  if (/steals a card/.test(line)) return { word: 'SNATCH!', kind: 'bad', sound: 'boing' };
  if (/adds .* to the fight/.test(line)) return { word: 'SURPRISE!', kind: 'bad', sound: 'boing' };
  if (/accepts .* help/.test(line)) return { word: 'TEAM UP!', kind: 'good', sound: 'win' };
  if (/ meets /.test(line)) return { word: 'GRRR!', kind: 'neutral', sound: 'boing' };
  if (/rolls \d/.test(line)) return null;
  return null;
}
