"use client";

import { useState, useEffect, useRef } from "react";
import { X, KeyRound, CheckCircle2, Trash2, ExternalLink } from "lucide-react";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  hasServerKey: boolean;
  modelName: string;
  sessionApiKey: string;
  onSaveSessionKey: (key: string) => void;
}

export function SettingsModal({
  open,
  onClose,
  hasServerKey,
  modelName,
  sessionApiKey,
  onSaveSessionKey,
}: SettingsModalProps) {
  const [draft, setDraft] = useState(sessionApiKey);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setDraft(sessionApiKey);
    previousFocusRef.current = document.activeElement as HTMLElement | null;

    // Move focus inside dialog cleanly
    const timer = setTimeout(() => {
      inputRef.current?.focus();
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
  }, [open, onClose, sessionApiKey]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSessionKey(draft.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="settings-title"
        aria-describedby="settings-description"
        className="w-full max-w-lg rounded-2xl border-2 border-slate-600 bg-[#0D1424] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-amber-300" aria-hidden="true" />
            <h2 id="settings-title" className="text-lg font-bold text-white">
              Gemini API Key Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Gemini API key settings dialog"
            className="rounded-lg p-2 text-slate-200 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm text-slate-200">
          <div
            role="status"
            className="flex items-center gap-2.5 rounded-xl border border-slate-600 bg-slate-900 px-3.5 py-2.5"
          >
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                hasServerKey || sessionApiKey ? "text-emerald-300" : "text-amber-300"
              }`}
              aria-hidden="true"
            />
            <span>
              {hasServerKey
                ? `Active: server key configured in .env.local using ${modelName}.`
                : sessionApiKey
                ? `Active: browser session key saved using ${modelName}.`
                : "Not configured: enter a Gemini API key below or set GEMINI_API_KEY in .env.local."}
            </span>
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <div>
              <label
                htmlFor="gemini-api-key-input"
                className="mb-1.5 block font-semibold text-white"
              >
                Browser Session Gemini API Key (optional)
              </label>
              <input
                ref={inputRef}
                id="gemini-api-key-input"
                type="password"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-describedby="settings-description"
                placeholder="Paste your Gemini API key here"
                autoComplete="off"
                className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-white placeholder:text-slate-400 focus:border-amber-300"
              />
            </div>

            <p id="settings-description" className="text-xs leading-relaxed text-slate-300">
              Stored only inside this browser tab&apos;s{" "}
              <code className="text-amber-200">sessionStorage</code> and sent only to your local server routes when analyzing charts. For permanent setup, add{" "}
              <code className="text-amber-200">GEMINI_API_KEY</code> to{" "}
              <code className="text-amber-200">.env.local</code> and restart the server.{" "}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-sky-300 underline hover:text-sky-200"
              >
                Create a Gemini key in Google AI Studio (opens in new tab)
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </p>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              {sessionApiKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraft("");
                    onSaveSessionKey("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/50 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/20"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Saved Browser Key
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-600 px-4 py-2 text-sm font-semibold text-slate-100 hover:bg-slate-800"
                >
                  Cancel Without Saving
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
                >
                  Save Session Key
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
