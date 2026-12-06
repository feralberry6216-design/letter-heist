// Synthesised WebAudio sounds for Letter Heist: no audio files, no network.
// Every sound is a short oscillator blip; the context is created lazily on
// the first user gesture so the browser never blocks it.

let ctx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (ctx === null) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function blip(freq, delay, dur, type = "sine", gain = 0.12) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

/** Soft tick when a letter is picked; pitch rises with the held word. */
export function soundPick(wordLength) {
  blip(520 + wordLength * 60, 0, 0.09, "triangle", 0.1);
}

export function soundUndo() {
  blip(340, 0, 0.08, "triangle", 0.08);
}

/** Two-note chime when a word is stolen clean. */
export function soundStolen() {
  blip(784, 0, 0.16, "sine", 0.14);
  blip(1175, 0.1, 0.24, "sine", 0.14);
}

/** Low buzz for a wrong word or a tripped alarm. */
export function soundAlarm() {
  blip(196, 0, 0.22, "sawtooth", 0.07);
  blip(185, 0.14, 0.26, "sawtooth", 0.07);
}

export function soundHint() {
  blip(988, 0, 0.12, "sine", 0.1);
}

/** Little fanfare for emptying the last vault. */
export function soundWin() {
  [523, 659, 784, 1047].forEach((freq, i) => blip(freq, i * 0.13, 0.3, "triangle", 0.13));
}

export function soundLose() {
  [392, 330, 262].forEach((freq, i) => blip(freq, i * 0.16, 0.3, "triangle", 0.11));
}
