"use client";

import { useEffect, useRef, useState } from "react";
import { Send, Mic, MicOff, MessageSquare, MapPin, Loader2 } from "lucide-react";
import type { QATurn, SceneGraph } from "@/types/scene";
import { getSpeechRecognitionCtor } from "@/lib/speech";

interface QAPanelProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  sceneGraph: SceneGraph | null;
  history: QATurn[];
  isAsking: boolean;
  onAsk: (question: string) => void;
  onJumpToRegionId: (regionId: string) => void;
  disabled: boolean;
  voiceTriggerCount: number;
}

export function QAPanel({
  inputRef,
  sceneGraph,
  history,
  isAsking,
  onAsk,
  onJumpToRegionId,
  disabled,
  voiceTriggerCount,
}: QAPanelProps) {
  const [question, setQuestion] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setVoiceSupported(Boolean(getSpeechRecognitionCtor()));
  }, []);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [history.length, isAsking]);

  const toggleVoice = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceError("Voice input is not supported in this browser.");
      return;
    }
    setVoiceError(null);
    const rec = new Ctor();
    rec.lang = "en-US";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (ev) => {
      const transcript = ev.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setQuestion(transcript);
        onAsk(transcript);
        setQuestion("");
      }
    };
    rec.onerror = () => {
      setVoiceError("Could not hear speech. Check microphone permission or type your question.");
      setIsListening(false);
    };
    rec.onend = () => {
      setIsListening(false);
    };
    recognitionRef.current = rec;
    setIsListening(true);
    try {
      rec.start();
    } catch {
      setIsListening(false);
    }
  };

  // Allow keyboard shortcut Shift+Q to start voice input directly
  useEffect(() => {
    if (voiceTriggerCount > 0 && !disabled && !isAsking && voiceSupported) {
      toggleVoice();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceTriggerCount]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || disabled || isAsking) return;
    onAsk(trimmed);
    setQuestion("");
  };

  return (
    <section
      aria-label="Ask AI follow-up questions"
      className="flex flex-col gap-3 rounded-2xl border border-slate-700/80 bg-[#0D1424] p-4"
    >
      <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-slate-300">
        <MessageSquare className="h-4 w-4 text-emerald-400" aria-hidden="true" />
        Ask Gemini About This Visual
      </h2>

      {/* Suggested Questions */}
      {sceneGraph && sceneGraph.suggestedQuestions.length > 0 && history.length === 0 && (
        <div className="flex flex-wrap gap-1.5">
          {sceneGraph.suggestedQuestions.map((q, i) => (
            <button
              key={i}
              type="button"
              disabled={disabled || isAsking}
              onClick={() => onAsk(q)}
              className="rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-left text-xs text-slate-200 transition hover:border-emerald-400 hover:bg-slate-800 disabled:opacity-40"
            >
              {q}
            </button>
          ))}
        </div>
      )}

      {/* Conversation History */}
      {history.length > 0 && (
        <div
          role="log"
          aria-live="polite"
          className="max-h-52 space-y-2.5 overflow-y-auto pr-1"
        >
          {history.map((turn) => (
            <div
              key={turn.id}
              className={`rounded-xl px-3 py-2 text-sm leading-relaxed ${
                turn.role === "user"
                  ? "ml-6 border border-sky-500/40 bg-sky-500/15 text-sky-100"
                  : "mr-4 border border-slate-700 bg-slate-900/90 text-slate-100"
              }`}
            >
              <span className="mb-0.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
                {turn.role === "user" ? "You" : "ChordSight AI"}
              </span>
              <p>{turn.text}</p>
              {turn.role === "assistant" && turn.focusRegionId && (
                <button
                  type="button"
                  onClick={() => onJumpToRegionId(turn.focusRegionId!)}
                  className="mt-2 inline-flex items-center gap-1 rounded-md bg-amber-400/20 px-2 py-1 text-xs font-semibold text-amber-300 hover:bg-amber-400/30"
                >
                  <MapPin className="h-3 w-3" aria-hidden="true" />
                  Jump &amp; Hear Region
                </button>
              )}
            </div>
          ))}
          {isAsking && (
            <div className="flex items-center gap-2 px-2 text-xs text-slate-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-400" aria-hidden="true" />
              Thinking…
            </div>
          )}
          <div ref={listEndRef} />
        </div>
      )}

      {voiceError && (
        <p className="text-xs text-amber-300" role="alert">
          {voiceError}
        </p>
      )}

      {/* Input Row */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <input
          ref={inputRef}
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={disabled || isAsking}
          placeholder={
            disabled
              ? "Load a chart or diagram first…"
              : "Ask a question (Q) — e.g. what is the highest point?"
          }
          aria-label="Ask a question about the chart or diagram"
          className="min-w-0 flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none disabled:opacity-50"
        />

        {voiceSupported && (
          <button
            type="button"
            onClick={toggleVoice}
            disabled={disabled || isAsking}
            aria-pressed={isListening}
            title="Ask with microphone (Shift+Q)"
            className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition disabled:opacity-40 ${
              isListening
                ? "border-rose-400 bg-rose-500 text-white animate-pulse"
                : "border-slate-700 bg-slate-800 text-slate-200 hover:border-emerald-400"
            }`}
          >
            {isListening ? (
              <MicOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Mic className="h-4 w-4" aria-hidden="true" />
            )}
            <span className="sr-only">
              {isListening ? "Stop voice input" : "Ask by voice"}
            </span>
          </button>
        )}

        <button
          type="submit"
          disabled={disabled || isAsking || !question.trim()}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-sm font-bold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Ask</span>
        </button>
      </form>
    </section>
  );
}
