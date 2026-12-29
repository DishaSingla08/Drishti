"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { X, Keyboard, Volume2 } from "lucide-react";
import type { AudioSettings } from "@/types/scene";
import { speakText, stopSpeaking } from "@/lib/speech";
import { sonification } from "@/lib/sonification";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
  settings: AudioSettings;
  onAnnounce: (msg: string) => void;
  suppressFocusSpeechRef?: React.MutableRefObject<number>;
}

const SHORTCUTS = [
  {
    keys: "Tab / Shift + Tab",
    spokenText: "Press Tab to move to the next control, or Shift plus Tab to go back. Voice Guide reads each one aloud.",
    desc: "Move cleanly between every control — Voice Guide reads each one aloud",
  },
  {
    keys: "G",
    spokenText: "Press G key to turn the built-in Voice Guide on or off.",
    desc: "Toggle built-in Voice Guide on or off",
  },
  {
    keys: "I",
    spokenText: "Press I key to hear where you are, which control is focused, and what comes next or before.",
    desc: "Where Am I? Speaks current section, focused control, and next or previous item",
  },
  {
    keys: "E",
    spokenText: "Press E key to jump straight into the Interactive Explorer.",
    desc: "Jump keyboard focus straight into the Interactive Explorer",
  },
  {
    keys: "Arrow Keys",
    spokenText: "Press Arrow keys to jump between regions in Smart Mode, or move the audio cursor smoothly in Free Mode.",
    desc: "Jump between regions in Smart Mode, or move audio cursor in Free Mode",
  },
  {
    keys: "N / P (or ] / [)",
    spokenText: "Press N key to move to the next region, or P key to move to the previous region in guided walkthrough order.",
    desc: "Step to Next or Previous region in guided walkthrough order",
  },
  {
    keys: "Shift + Arrow",
    spokenText: "Press Shift plus Arrow keys to move the cursor in larger steps in Free Mode.",
    desc: "Move cursor in larger steps in Free Mode",
  },
  {
    keys: "Enter",
    spokenText: "Press Enter key to hear the full description and connections of the focused region.",
    desc: "Read full description and connections of the focused region",
  },
  {
    keys: "Space",
    spokenText: "Press Space bar to play or stop the musical Audio Tour, or to activate the focused button.",
    desc: "Play or stop the Audio Tour, or activate the focused button",
  },
  {
    keys: "M",
    spokenText: "Press M key to switch between Smart Jump Mode and Free Cursor Mode.",
    desc: "Toggle between Smart Jump Mode and Free Cursor Mode",
  },
  {
    keys: "S",
    spokenText: "Press S key to hear the AI summary and key takeaways read aloud.",
    desc: "Read the AI summary and key takeaways aloud",
  },
  {
    keys: "K",
    spokenText: "Press K key to hear just the key takeaways read aloud.",
    desc: "Read the key takeaways aloud",
  },
  {
    keys: "T",
    spokenText: "Press T key to run the Left, Center, and Right headphone stereo test.",
    desc: "Run Left to Center to Right headphone stereo test",
  },
  {
    keys: "U",
    spokenText: "Press U key to open the file picker and upload a chart or diagram image.",
    desc: "Open file picker to upload a chart or diagram image",
  },
  {
    keys: "1 / 2 / 3 / 4",
    spokenText: "Press 1 for a random Line Chart, 2 for a Bar Chart, 3 for a Pie Chart, or 4 for a Flowchart.",
    desc: "Generate random Line Chart, Bar Chart, Pie Chart, or Flowchart for testing",
  },
  {
    keys: "R",
    spokenText: "Press R key to re-analyze the current image with Gemini AI.",
    desc: "Re-analyze the current image with Gemini AI",
  },
  {
    keys: "C / D",
    spokenText: "Press C key to copy the plain-text transcript, or D key to download it.",
    desc: "Copy or download plain-text Braille-friendly transcript",
  },
  {
    keys: "Q / Shift + Q",
    spokenText: "Press Q key to type a question for Gemini AI, or Shift plus Q to ask using your microphone.",
    desc: "Focus AI question box, or ask using your microphone",
  },
  {
    keys: "V",
    spokenText: "Press V key to show or hide the visual bounding-box overlay.",
    desc: "Toggle visual bounding-box overlay",
  },
  {
    keys: "L",
    spokenText: "Press L key to switch between Light Mode and Dark Mode.",
    desc: "Switch between Light Mode and Dark Mode",
  },
  {
    keys: "Ctrl + V",
    spokenText: "Press Control plus V to paste any chart screenshot from your clipboard.",
    desc: "Paste any chart screenshot from your clipboard",
  },
  {
    keys: "Esc",
    spokenText: "Press Escape key to immediately silence all music and speech, or close open menus.",
    desc: "Immediately silence all music and speech, or close dialogs",
  },
  {
    keys: "H / Shift + H",
    spokenText: "Press H key to open the shortcut keys popup menu, and press Shift plus H to close it.",
    desc: "Open or close this voice-guided keyboard shortcuts menu",
  },
];

export function ShortcutsModal({
  open,
  onClose,
  settings,
  onAnnounce,
  suppressFocusSpeechRef,
}: ShortcutsModalProps) {
  const [activeIndex, setActiveIndex] = useState<number>(-1);
  const [reminder, setReminder] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const speakShortcut = useCallback(
    (index: number) => {
      const s = SHORTCUTS[index];
      if (!s) return;
      const line = s.spokenText;
      const progressPan = SHORTCUTS.length > 1 ? index / (SHORTCUTS.length - 1) : 0.5;
      sonification.playFocusTick(progressPan, settingsRef.current);
      onAnnounce(line);
      speakText(line, { ...settingsRef.current, muted: false }, { interrupt: true });
    },
    [onAnnounce]
  );

  const handleCloseWithVoice = useCallback(() => {
    if (suppressFocusSpeechRef) {
      suppressFocusSpeechRef.current = performance.now() + 800;
    }
    const msg = "Keyboard shortcuts menu closed.";
    onAnnounce(msg);
    speakText(msg, { ...settingsRef.current, muted: false }, { interrupt: true });
    onClose();
  }, [onAnnounce, onClose, suppressFocusSpeechRef]);

  // Smoothly scroll highlighted item into view
  useEffect(() => {
    if (activeIndex >= 0) {
      itemRefs.current[activeIndex]?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [activeIndex]);

  useEffect(() => {
    if (!open) {
      setActiveIndex(-1);
      setReminder(null);
      return;
    }

    previousFocusRef.current = document.activeElement as HTMLElement | null;
    setActiveIndex(-1);
    setReminder(null);

    // Suppress generic VoiceNavigator button readout so our dedicated menu voice plays cleanly
    if (suppressFocusSpeechRef) {
      suppressFocusSpeechRef.current = performance.now() + 1200;
    }

    // Move keyboard focus directly onto the dialog container itself (not the Close button)
    const timer = setTimeout(() => {
      dialogRef.current?.focus();
      const intro = "Keyboard shortcuts guide opened. Press Down Arrow to hear each shortcut, Up Arrow to go back, or Shift plus H to close.";
      onAnnounce(intro);
      speakText(intro, { ...settingsRef.current, muted: false }, { interrupt: true });
    }, 30);

    return () => {
      clearTimeout(timer);
      if (suppressFocusSpeechRef) {
        suppressFocusSpeechRef.current = performance.now() + 500;
      }
      previousFocusRef.current?.focus();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Keyboard navigation inside the Shortcuts dialog
  useEffect(() => {
    if (!open) return;

    const onKey = (e: KeyboardEvent) => {
      // Shift + H closes the popup menu
      if (e.shiftKey && e.key.toLowerCase() === "h") {
        e.preventDefault();
        e.stopPropagation();
        handleCloseWithVoice();
        return;
      }

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        stopSpeaking();
        handleCloseWithVoice();
        return;
      }

      if (e.key === "ArrowDown" || e.key === "ArrowRight") {
        e.preventDefault();
        setReminder(null);
        sonification.unlock();
        setActiveIndex((prev) => {
          if (prev >= SHORTCUTS.length - 1) {
            sonification.playBoundaryTick(0.95, settingsRef.current, true);
            const endMsg = "You have reached the end of the shortcuts menu. Press Up Arrow to go back, Home to start from the beginning, or Shift plus H to close.";
            onAnnounce(endMsg);
            speakText(endMsg, { ...settingsRef.current, muted: false }, { interrupt: true });
            return prev;
          }
          const next = prev < 0 ? 0 : prev + 1;
          speakShortcut(next);
          return next;
        });
        return;
      }

      if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
        e.preventDefault();
        setReminder(null);
        sonification.unlock();
        setActiveIndex((prev) => {
          if (prev <= 0) {
            sonification.playBoundaryTick(0.05, settingsRef.current, true);
            const startMsg =
              prev < 0
                ? "Beginning of shortcuts menu. Press Down Arrow to hear the first shortcut, or Shift plus H to close."
                : "Beginning of shortcuts menu. That is the first shortcut. Press Down Arrow for the next one, or Shift plus H to close.";
            onAnnounce(startMsg);
            speakText(startMsg, { ...settingsRef.current, muted: false }, { interrupt: true });
            return prev < 0 ? -1 : 0;
          }
          const next = prev - 1;
          speakShortcut(next);
          return next;
        });
        return;
      }

      if (e.key === "Home") {
        e.preventDefault();
        sonification.unlock();
        setActiveIndex(0);
        speakShortcut(0);
        return;
      }

      if (e.key === "End") {
        e.preventDefault();
        sonification.unlock();
        const last = SHORTCUTS.length - 1;
        setActiveIndex(last);
        const s = SHORTCUTS[last];
        const msg = `${s.spokenText} You have reached the end of the shortcuts menu.`;
        onAnnounce(msg);
        speakText(msg, { ...settingsRef.current, muted: false }, { interrupt: true });
        return;
      }

      if (
        (e.key === "Enter" || e.key === " ") &&
        document.activeElement === dialogRef.current
      ) {
        e.preventDefault();
        if (activeIndex >= 0) {
          speakShortcut(activeIndex);
        } else {
          setActiveIndex(0);
          speakShortcut(0);
        }
        return;
      }

      if (e.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
        return;
      }

      // If user presses an app shortcut while the popup is still open, remind them to close it first
      const ignored = new Set(["Shift", "Control", "Alt", "Meta", "CapsLock", "Enter", " "]);
      if (!ignored.has(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.length === 1) {
        e.preventDefault();
        sonification.unlock();
        sonification.playBoundaryTick(0.5, settingsRef.current, true);
        const pressedLabel = e.shiftKey
          ? `Shift plus ${e.key.toUpperCase()}`
          : e.key.toUpperCase();
        const msg = `The shortcuts menu is still open. Close it first by pressing Shift plus H or Escape, then press ${pressedLabel}.`;
        setReminder(msg);
        onAnnounce(msg);
        speakText(msg, { ...settingsRef.current, muted: false }, { interrupt: true });
      }
    };

    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [activeIndex, handleCloseWithVoice, onAnnounce, open, speakShortcut]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={handleCloseWithVoice}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        aria-describedby="shortcuts-instructions"
        className="w-full max-w-xl rounded-2xl border-2 border-slate-500 bg-[#0D1424] p-6 shadow-2xl focus:outline-none focus-visible:ring-4 focus-visible:ring-amber-300"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-sky-300" aria-hidden="true" />
            <h2 id="shortcuts-title" className="text-lg font-bold text-white">
              Keyboard Shortcuts Guide
            </h2>
          </div>
          <button
            type="button"
            onClick={handleCloseWithVoice}
            aria-label="Close keyboard shortcuts guide (Shift plus H or Escape)"
            className="rounded-lg p-2 text-slate-200 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p
          id="shortcuts-instructions"
          className="mt-2 flex items-center gap-2 text-sm text-slate-200"
        >
          <Volume2 className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          <span>
            Press <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-amber-300">↓</kbd> /{" "}
            <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-amber-300">↑</kbd> to hear each shortcut ({activeIndex >= 0 ? `${activeIndex + 1} of ${SHORTCUTS.length}` : `${SHORTCUTS.length} total`}), or{" "}
            <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-amber-300">Shift+H</kbd> to close.
          </span>
        </p>

        {reminder && (
          <div
            role="status"
            className="mt-3 rounded-xl border border-amber-300 bg-amber-500/20 px-3.5 py-2.5 text-sm font-semibold text-amber-100"
          >
            {reminder}
          </div>
        )}

        <div
          role="list"
          aria-label="Keyboard shortcuts list"
          className="mt-4 max-h-[58vh] space-y-1.5 overflow-y-auto pr-1 text-sm"
        >
          {SHORTCUTS.map((s, idx) => {
            const isSelected = idx === activeIndex;
            return (
              <div
                key={s.keys}
                ref={(el) => {
                  itemRefs.current[idx] = el;
                }}
                role="listitem"
                aria-current={isSelected ? "true" : undefined}
                onClick={() => {
                  setActiveIndex(idx);
                  speakShortcut(idx);
                }}
                className={`flex cursor-pointer items-center justify-between gap-4 rounded-xl border px-3.5 py-2.5 transition ${
                  isSelected
                    ? "border-amber-300 bg-amber-400/20 text-white"
                    : "border-slate-800 bg-slate-900/60 text-slate-100 hover:border-slate-600"
                }`}
              >
                <span>
                  <span className="sr-only">
                    Shortcut {idx + 1} of {SHORTCUTS.length}:{" "}
                  </span>
                  {s.desc}
                </span>
                <kbd
                  className={`shrink-0 rounded-lg border px-2.5 py-1 font-mono text-xs font-bold ${
                    isSelected
                      ? "border-amber-300 bg-amber-300 text-slate-950"
                      : "border-slate-500 bg-slate-950 text-amber-300"
                  }`}
                >
                  {s.keys}
                </kbd>
              </div>
            );
          })}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-200">
            {activeIndex === SHORTCUTS.length - 1
              ? "End of shortcuts menu — press Shift+H to close."
              : "Use Home / End to jump to the first or last shortcut."}
          </span>
          <button
            type="button"
            onClick={handleCloseWithVoice}
            className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            Close Menu (Shift+H)
          </button>
        </div>
      </div>
    </div>
  );
}
