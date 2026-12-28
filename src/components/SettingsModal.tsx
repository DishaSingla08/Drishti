"use client";

import { useState, useEffect } from "react";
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

  useEffect(() => {
    if (open) setDraft(sessionApiKey);
  }, [open, sessionApiKey]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSessionKey(draft.trim());
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0D1424] p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-amber-400" aria-hidden="true" />
            <h2 id="settings-title" className="text-lg font-bold text-white">
              Gemini API Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-sm text-slate-300">
          <div className="flex items-center gap-2 rounded-xl border border-slate-700/80 bg-slate-900/80 px-3.5 py-2.5">
            <CheckCircle2
              className={`h-4 w-4 shrink-0 ${
                hasServerKey || sessionApiKey ? "text-emerald-400" : "text-slate-500"
              }`}
              aria-hidden="true"
            />
            <span>
              {hasServerKey
                ? `Server key detected (.env.local) — using ${modelName}.`
                : sessionApiKey
                ? `Using your browser session Gemini key — model ${modelName}.`
                : "No Gemini API key configured yet."}
            </span>
          </div>

          <form onSubmit={handleSave} className="space-y-3">
            <label className="block">
              <span className="mb-1.5 block font-semibold text-slate-200">
                Browser Session Gemini API Key (optional)
              </span>
              <input
                type="password"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="AIza..."
                autoComplete="off"
                className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 font-mono text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </label>
            <p className="text-xs leading-relaxed text-slate-400">
              Stored only in this browser tab&apos;s <code className="text-slate-300">sessionStorage</code> and sent strictly to your local API routes when calling Gemini. For permanent setup, set{" "}
              <code className="text-slate-300">GEMINI_API_KEY</code> in{" "}
              <code className="text-slate-300">.env.local</code> and restart the server.{" "}
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-sky-400 underline hover:text-sky-300"
              >
                Get a Gemini key
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            </p>

            <div className="flex items-center justify-between pt-2">
              {sessionApiKey ? (
                <button
                  type="button"
                  onClick={() => {
                    setDraft("");
                    onSaveSessionKey("");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/15"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear Key
                </button>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-amber-400 px-4 py-2 text-sm font-bold text-slate-950 hover:bg-amber-300"
                >
                  Save Key
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
