"use client";

import { useEffect, useRef } from "react";
import { X, Keyboard } from "lucide-react";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: "Tab / Shift + Tab", desc: "Move cleanly between every control — Voice Guide reads each one aloud" },
  { keys: "G", desc: "Toggle built-in Voice Guide on/off (reads buttons & sections as you Tab)" },
  { keys: "I", desc: "Where Am I? Speaks current section, focused control, and next/previous item" },
  { keys: "E", desc: "Jump keyboard focus straight into the Interactive Chart Explorer" },
  { keys: "Arrow Keys", desc: "Jump between regions (Smart Mode) or move audio cursor (Free Mode)" },
  { keys: "N / P (or ] / [)", desc: "Step to Next or Previous region in guided walkthrough order" },
  { keys: "Shift + Arrow", desc: "Move cursor in larger steps in Free Mode" },
  { keys: "Enter", desc: "Read full description and connections of focused region" },
  { keys: "Space", desc: "Play/stop Audio Tour (or activate the focused button normally)" },
  { keys: "M", desc: "Toggle Smart Jump Mode / Free Cursor Mode" },
  { keys: "S", desc: "Read the AI summary aloud" },
  { keys: "T", desc: "Run Left to Center to Right headphone stereo test" },
  { keys: "U", desc: "Open file picker to upload a chart or diagram image" },
  { keys: "1 / 2 / 3 / 4", desc: "Generate random Line, Bar, Pie chart, or Flowchart for testing" },
  { keys: "R", desc: "Re-analyze the current image with Gemini AI" },
  { keys: "C / D", desc: "Copy or Download plain-text Braille-friendly transcript" },
  { keys: "Q / Shift + Q", desc: "Focus AI question box / ask using microphone" },
  { keys: "V", desc: "Toggle visual bounding-box overlay" },
  { keys: "Ctrl + V", desc: "Paste any chart screenshot from your clipboard" },
  { keys: "Esc", desc: "Immediately silence all music and speech (or close dialogs)" },
  { keys: "H or ?", desc: "Open this keyboard shortcuts guide" },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const timer = setTimeout(() => {
      closeBtnRef.current?.focus();
    }, 10);

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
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
      }
    };

    window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("keydown", onKey);
      previousFocusRef.current?.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="shortcuts-title"
        className="w-full max-w-xl rounded-2xl border-2 border-slate-600 bg-[#0D1424] p-6 shadow-2xl"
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
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts guide"
            className="rounded-lg p-2 text-slate-200 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <p className="mt-2 text-sm text-slate-300">
          Use Tab and Shift+Tab to move between sections, or press any single shortcut key below when not typing in a text field.
        </p>

        <dl className="mt-4 max-h-[60vh] divide-y divide-slate-800 overflow-y-auto pr-1 text-sm">
          {SHORTCUTS.map((s) => (
            <div
              key={s.keys}
              className="flex items-center justify-between gap-4 py-2.5"
            >
              <dd className="text-slate-100">{s.desc}</dd>
              <dt className="shrink-0">
                <kbd className="rounded-lg border border-slate-500 bg-slate-900 px-2.5 py-1 font-mono text-xs font-bold text-amber-300">
                  {s.keys}
                </kbd>
              </dt>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
          >
            Done Reading Shortcuts
          </button>
        </div>
      </div>
    </div>
  );
}
