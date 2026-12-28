"use client";

import { useEffect } from "react";
import { X, Keyboard } from "lucide-react";

interface ShortcutsModalProps {
  open: boolean;
  onClose: () => void;
}

const SHORTCUTS = [
  { keys: "Space", desc: "Play or stop the musical Audio Tour" },
  { keys: "Arrow Keys", desc: "Jump between regions (Smart Mode) or move audio cursor (Free Mode)" },
  { keys: "Shift + Arrow", desc: "Move cursor in larger steps in Free Mode" },
  { keys: "Enter", desc: "Read full description and connections of focused region" },
  { keys: "M", desc: "Toggle Smart Jump Mode / Free Cursor Mode" },
  { keys: "S", desc: "Read the AI summary aloud" },
  { keys: "T", desc: "Run Left → Center → Right headphone stereo test" },
  { keys: "Q / Shift+Q", desc: "Focus AI question box / ask using microphone" },
  { keys: "V", desc: "Toggle visual bounding-box overlay" },
  { keys: "Ctrl + V", desc: "Paste any chart screenshot from your clipboard" },
  { keys: "Esc", desc: "Immediately silence all music and speech" },
  { keys: "H or ?", desc: "Open this keyboard guide" },
];

export function ShortcutsModal({ open, onClose }: ShortcutsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0D1424] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-5 w-5 text-sky-400" aria-hidden="true" />
            <h2 id="shortcuts-title" className="text-lg font-bold text-white">
              Keyboard Shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close keyboard shortcuts"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <ul className="mt-4 divide-y divide-slate-800 text-sm">
          {SHORTCUTS.map((s) => (
            <li key={s.keys} className="flex items-center justify-between gap-4 py-2.5">
              <span className="text-slate-200">{s.desc}</span>
              <kbd className="shrink-0 rounded-lg border border-slate-600 bg-slate-900 px-2 py-1 font-mono text-xs font-semibold text-amber-300">
                {s.keys}
              </kbd>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
