let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function unlockAudio(): void {
  getAudioContext();
}

function playTone(
  freq: number,
  durationSec: number,
  startOffsetSec = 0,
  volume = 0.14,
  type: OscillatorType = 'sine'
) {
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime + startOffsetSec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playCorrectSound(enabled: boolean): void {
  if (!enabled) return;
  // Bright rising desert-marimba style chime
  playTone(587.33, 0.16, 0, 0.14, 'triangle'); // D5
  playTone(880.0, 0.24, 0.08, 0.16, 'sine'); // A5
}

export function playPassSound(enabled: boolean): void {
  if (!enabled) return;
  // Soft muted low sandstone tick
  playTone(280, 0.14, 0, 0.11, 'sine');
  playTone(220, 0.16, 0.06, 0.09, 'sine');
}

export function playCountdownPip(enabled: boolean, finalGo = false): void {
  if (!enabled) return;
  if (finalGo) {
    playTone(523.25, 0.14, 0, 0.13, 'triangle');
    playTone(783.99, 0.22, 0.07, 0.15, 'sine');
  } else {
    playTone(440, 0.09, 0, 0.1, 'sine');
  }
}

export function playRoundEndSound(enabled: boolean): void {
  if (!enabled) return;
  playTone(523.25, 0.15, 0, 0.12, 'triangle');
  playTone(659.25, 0.15, 0.11, 0.12, 'triangle');
  playTone(783.99, 0.3, 0.22, 0.14, 'sine');
}

export function triggerHaptic(
  pattern: 'correct' | 'pass' | 'tick' | 'end',
  enabled: boolean
): void {
  if (!enabled || typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    if (pattern === 'correct') navigator.vibrate([22, 30, 38]);
    else if (pattern === 'pass') navigator.vibrate(28);
    else if (pattern === 'tick') navigator.vibrate(14);
    else if (pattern === 'end') navigator.vibrate([45, 45, 70]);
  } catch {
    // Ignore unsupported platforms
  }
}

// Latin American Spanish Web Speech API voice priority:
// 1) es-MX  2) es-US  3) any es-* excluding es-ES  4) any Spanish fallback
export function selectLatAmSpanishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  if (!voices || voices.length === 0) return null;

  const norm = (lang: string) => lang.replace('_', '-').toLowerCase();

  const esMX = voices.find((v) => norm(v.lang) === 'es-mx' || norm(v.lang).startsWith('es-mx-'));
  if (esMX) return esMX;

  const esUS = voices.find((v) => norm(v.lang) === 'es-us' || norm(v.lang).startsWith('es-us-'));
  if (esUS) return esUS;

  const esLatAm = voices.find((v) => {
    const l = norm(v.lang);
    return l.startsWith('es-') && !l.startsWith('es-es');
  });
  if (esLatAm) return esLatAm;

  const esAny = voices.find((v) => norm(v.lang) === 'es' || norm(v.lang).startsWith('es'));
  return esAny || null;
}

export function speakLatAmSpanish(text: string): boolean {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return false;
  }

  try {
    const synth = window.speechSynthesis;
    synth.cancel();

    const doSpeak = () => {
      const utterance = new SpeechSynthesisUtterance(text);
      const voices = synth.getVoices();
      const chosen = selectLatAmSpanishVoice(voices);
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang;
      } else {
        utterance.lang = 'es-MX';
      }
      utterance.rate = 0.94;
      utterance.pitch = 1.0;
      synth.speak(utterance);
    };

    const existing = synth.getVoices();
    if (existing.length > 0) {
      doSpeak();
    } else {
      const onReady = () => {
        synth.removeEventListener('voiceschanged', onReady);
        doSpeak();
      };
      synth.addEventListener('voiceschanged', onReady);
      // Fallback in case voiceschanged never fires
      setTimeout(() => {
        synth.removeEventListener('voiceschanged', onReady);
        if (!synth.speaking) doSpeak();
      }, 250);
    }
    return true;
  } catch {
    return false;
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore
    }
  }
}
