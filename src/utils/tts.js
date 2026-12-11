// Bina's voice: the browser's own text-to-speech (Web Speech API).
// Nothing to install and no server involved; the voice comes from the browser or the OS.
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
export const ttsSupported = !!synth && typeof window.SpeechSynthesisUtterance === 'function';

// Indonesian female voices, best first:
// Edge "Microsoft Gadis Online (Natural)", Chrome "Google Bahasa Indonesia",
// Apple "Damayanti", then anything that says it is female.
const FEMALE = [/gadis/i, /google bahasa indonesia/i, /damayanti/i, /female|wanita|perempuan/i];
const MALE = /ardi|andika|\bmale\b|pria/i;
// neural / server voices sound far less robotic than the small offline ones
const NATURAL = /natural|online|neural|enhanced|premium|siri/i;

let voice = null;
function pickVoice() {
  const indo = synth.getVoices().filter((v) => /^id([-_]|$)/i.test(v.lang) && !MALE.test(v.name));
  const score = (v) => {
    const rank = FEMALE.findIndex((re) => re.test(v.name));
    return (NATURAL.test(v.name) ? 0 : 10) + (rank < 0 ? FEMALE.length : rank);
  };
  voice = indo.sort((a, b) => score(a) - score(b))[0] || null;
}
if (ttsSupported) {
  pickVoice();
  synth.addEventListener?.('voiceschanged', pickVoice);
}

// The name of the voice in use, or null when the device has no Indonesian voice.
export const voiceName = () => voice?.name || null;

// Text as it should be read aloud: no markup, words a speech engine would spell out
// letter by letter or stumble over rewritten the way a person says them.
const SAY = [
  [/@\s*/g, ''],
  [/\bBINUS(IAN)?\b/g, (_, ian) => (ian ? 'Binusian' : 'Binus')],
  [/\bBINUSMAYA\b/g, 'Binusmaya'],
  [/\bLKC\b/g, 'L K C'],
  [/\bSSC\b/g, 'S S C'],
  [/\bSB\b/g, 'semi basement'],
  [/\bL\.(B|\d+)\.(\d+)\b/g, (_, f, n) => `titik ${f === 'B' ? 'B' : f} ${n}`],
  [/(\d+)\s*°/g, '$1 derajat'],
  [/\s*&\s*/g, ' dan '],
  [/\s*\/\s*/g, ' atau '],
  [/[()]/g, ', '],
  [/\s*[·•–—]\s*/g, ', '],
  [/[*_#`"“”]/g, ''],
  [/\s+,/g, ','],
  [/,\s*,+/g, ','],
  [/\s+/g, ' '],
];
const forSpeech = (text) => SAY.reduce((t, [re, to]) => t.replace(re, to), text).trim();

// Chrome stops a long utterance after about 15 seconds, but one utterance per sentence
// leaves a pause after every full stop. Sentences are joined into pieces of up to ~180
// characters: natural flow, still under the limit.
const pieces = (text) => {
  const parts = forSpeech(text).match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) || [];
  return parts.reduce((out, s) => {
    const last = out[out.length - 1];
    if (last && last.length + s.length < 180) out[out.length - 1] = `${last} ${s}`;
    else out.push(s);
    return out;
  }, []);
};

let session = 0;
let endCurrent = null;

// Reads text aloud. onStart runs when she starts talking, onEnd when she stops
// (finished, interrupted by the next line, or hushed).
export function speak(text, { onStart, onEnd } = {}) {
  if (!ttsSupported) return;
  hush();
  const parts = pieces(text || '');
  if (!parts.length) return;
  const id = ++session;
  let started = false;
  const finish = () => {
    if (endCurrent !== finish) return;
    endCurrent = null;
    onEnd?.();
  };
  endCurrent = finish;
  parts.forEach((part, i) => {
    const u = new window.SpeechSynthesisUtterance(part);
    u.lang = voice?.lang || 'id-ID';
    if (voice) u.voice = voice;
    // close to the voice's own pitch and pace: a raised pitch is what made her sound
    // squeaky and robotic; a touch slower reads better than the default
    u.rate = 0.96;
    u.pitch = 1.04;
    u.onstart = () => {
      if (id !== session || started) return;
      started = true;
      onStart?.();
    };
    u.onend = () => { if (id === session && i === parts.length - 1) finish(); };
    u.onerror = () => { if (id === session) { synth.cancel(); finish(); } };
    synth.speak(u);
  });
  synth.resume(); // Chrome sometimes leaves the queue paused
}

// Stops talking now.
export function hush() {
  if (!ttsSupported) return;
  session += 1;
  const end = endCurrent;
  endCurrent = null;
  synth.cancel();
  end?.();
}
