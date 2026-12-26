// Small sound helper: UI beeps plus a "soundbox" voice alert.

let ctx = null;

function audio() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() {
  audio();
}

export function beep(freq = 660, dur = 0.09, type = 'sine', gain = 0.06) {
  const ac = audio();
  if (!ac) return;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  g.gain.value = gain;
  osc.connect(g);
  g.connect(ac.destination);
  const t = ac.currentTime;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function chime() {
  beep(880, 0.12, 'sine', 0.05);
  setTimeout(() => beep(1180, 0.16, 'sine', 0.05), 110);
}

export function buzz() {
  beep(180, 0.18, 'square', 0.05);
  if (navigator.vibrate) navigator.vibrate(40);
}

export function crash() {
  beep(90, 0.22, 'sawtooth', 0.08);
  if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
}

/** Soundbox style voice alert for a real UPI credit. */
export function speakReceived(amount) {
  const ac = audio();
  if (ac) beep(1500, 0.1, 'sine', 0.05);
  if (!('speechSynthesis' in window)) return;
  const say = (text, lang, rate = 1) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang;
    u.rate = rate;
    u.pitch = 1.05;
    speechSynthesis.speak(u);
  };
  speechSynthesis.cancel();
  say('DesiPay', 'en-IN', 1.1);
  setTimeout(() => say(amount + ' rupees received', 'en-IN', 1), 550);
  setTimeout(() => say('Payment successful', 'en-IN', 1), 1600);
}

export function speakFake() {
  if (!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance('No payment received in bank account');
  u.lang = 'en-IN';
  speechSynthesis.cancel();
  speechSynthesis.speak(u);
}
