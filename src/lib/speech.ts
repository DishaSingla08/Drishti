import type { AudioSettings } from "@/types/scene";

export function isSpeechSupported(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function stopSpeaking(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function speakText(
  text: string,
  settings: AudioSettings,
  options?: { interrupt?: boolean; onEnd?: () => void }
): void {
  if (!isSpeechSupported() || settings.muted || settings.speechVolume <= 0.01) {
    options?.onEnd?.();
    return;
  }
  const clean = text.trim();
  if (!clean) {
    options?.onEnd?.();
    return;
  }

  try {
    if (options?.interrupt !== false) {
      window.speechSynthesis.cancel();
    }
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.rate = Math.max(0.6, Math.min(2.0, settings.speechRate));
    // Deeper, calmer low-TTS pitch matching the approved Microsoft David preview
    utterance.pitch = 0.8;
    utterance.volume = Math.max(0, Math.min(1, settings.speechVolume));
    utterance.lang = "en-US";

    const voices = window.speechSynthesis.getVoices();
    const preferred =
      voices.find((v) => v.name.toLowerCase().includes("microsoft david")) ||
      voices.find((v) => v.name.toLowerCase().includes("david")) ||
      voices.find((v) => v.lang.startsWith("en") && v.localService) ||
      voices.find((v) => v.lang.startsWith("en"));
    if (preferred) {
      utterance.voice = preferred;
    }

    if (options?.onEnd) {
      utterance.onend = options.onEnd;
      utterance.onerror = options.onEnd;
    }

    window.speechSynthesis.speak(utterance);
  } catch {
    options?.onEnd?.();
  }
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

export function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}
