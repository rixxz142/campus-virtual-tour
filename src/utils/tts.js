// Bina's voice: the browser's own text-to-speech (Web Speech API).
// Nothing to install and no server involved; the voice comes from the browser or the OS.
const synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
export const ttsSupported = !!synth && typeof window.SpeechSynthesisUtterance === 'function';

// Indonesian female voices, best first:
// Edge "Microsoft Gadis Online (Natural)", Chrome "Google Bahasa Indonesia",
// Apple "Damayanti", then anything that says it is female.
const FEMALE = [/gadis/i, /google bahasa indonesia/i, /damayanti/i, /female|wanita|perempuan/i];
const MALE = /ardi|andika|\bmale\b|pria/i;

let voice = null;
function pickVoice() {
  const indo = synth.getVoices().filter((v) => /^id([-_]|$)/i.test(v.lang));
  voice = FEMALE.map((re) => indo.find((v) => re.test(v.name))).find(Boolean)
    || indo.find((v) => !MALE.test(v.name))
    || null;
}
if (ttsSupported) {
  pickVoice();
  synth.addEventListener?.('voiceschanged', pickVoice);
}

// The name of the voice in use, or null when the device has no Indonesian voice.
export const voiceName = () => voice?.name || null;

// Text as it should be read aloud: no markup, "@Bandung" read as "Bandung".
const forSpeech = (text) => text
  .replace(/[*_#`]/g, '')
  .replace(/@\s*/g, '')
  .replace(/\s+/g, ' ')
  .trim();

// Chrome stops long utterances after about 15 seconds, so speak one sentence at a time.
const sentences = (text) => forSpeech(text).match(/[^.!?]+[.!?]*/g)?.map((s) => s.trim()).filter(Boolean) || [];

let session = 0;
let endCurrent = null;

// Reads text aloud. onStart runs when she starts talking, onEnd when she stops
// (finished, interrupted by the next line, or hushed).
export function speak(text, { onStart, onEnd } = {}) {
  if (!ttsSupported) return;
  hush();
  const parts = sentences(text || '');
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
    u.rate = 1.03;
    u.pitch = 1.2; // a little higher: she is a fairy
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
