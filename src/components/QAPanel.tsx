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
      setVoiceError("Voice input is not supported in this browser. Please type your question below.");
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
      id="ask-question"
      tabIndex={-1}
      aria-labelledby="qa-heading"
      className="flex w-full min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-slate-600 bg-[#0D1424] p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
    >
      <h2
        id="qa-heading"
        className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-white"
      >
        <MessageSquare className="h-4 w-4 text-emerald-300" aria-hidden="true" />
        Ask Gemini About This Visual
      </h2>

      {/* Suggested Questions — clean horizontal row across full width */}
      {sceneGraph && sceneGraph.suggestedQuestions.length > 0 && history.length === 0 && (
        <div
          role="group"
          aria-label="Suggested questions"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-3"
        >
          {sceneGraph.suggestedQuestions.map((q, i) => (
            <button
              key={i}
              type="button"
              disabled={disabled || isAsking}
              onClick={() => onAsk(q)}
              className="flex h-full w-full items-center justify-start rounded-xl border border-slate-500 bg-slate-800 px-3.5 py-2.5 text-left text-xs font-medium leading-snug text-white whitespace-normal break-words transition hover:border-emerald-300 disabled:opacity-45"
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
          aria-busy={isAsking}
          aria-label="Conversation with ChordSight AI"
          className="max-h-56 space-y-2.5 overflow-y-auto pr-1"
        >
          {history.map((turn) => (
            <div
              key={turn.id}
              className={`rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                turn.role === "user"
                  ? "ml-6 border border-sky-400/70 bg-sky-500/20 text-white"
                  : "mr-4 border border-slate-600 bg-slate-900 text-white"
              }`}
            >
              <span className="mb-0.5 block text-[11px] font-bold uppercase tracking-wider text-slate-200">
                {turn.role === "user" ? "Your question" : "ChordSight AI answer"}
              </span>
              <p>{turn.text}</p>
              {turn.role === "assistant" && turn.focusRegionId && (
                <button
                  type="button"
                  onClick={() => onJumpToRegionId(turn.focusRegionId!)}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-amber-300/60 bg-amber-400/20 px-2.5 py-1.5 text-xs font-semibold text-amber-100 hover:bg-amber-400/30"
                >
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Jump to and Hear Referenced Region
                </button>
              )}
            </div>
          ))}
          {isAsking && (
            <div className="flex items-center gap-2 px-2 text-xs text-slate-200">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" aria-hidden="true" />
              Waiting for Gemini AI answer…
            </div>
          )}
          <div ref={listEndRef} />
        </div>
      )}

      {voiceError && (
        <p className="text-xs font-medium text-amber-200" role="alert">
          {voiceError}
        </p>
      )}

      {/* Accessible Form with Explicit Label */}
      <form onSubmit={handleSubmit} className="space-y-2">
        <label htmlFor="ai-question-input" className="block text-xs font-semibold text-slate-200">
          Type or speak a follow-up question (shortcut Q, voice Shift+Q)
        </label>
        <div className="flex items-center gap-2">
          <input
            ref={inputRef}
            id="ai-question-input"
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={disabled || isAsking}
            placeholder={
              disabled
                ? "Load a chart or diagram first"
                : "Example: Which bar is highest?"
            }
            className="min-w-0 flex-1 rounded-xl border border-slate-500 bg-slate-950 px-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-amber-300 disabled:opacity-50"
          />

          {voiceSupported && (
            <button
              type="button"
              onClick={toggleVoice}
              disabled={disabled || isAsking}
              aria-pressed={isListening}
              aria-label={
                isListening
                  ? "Stop microphone voice recording"
                  : "Ask question using microphone (Shift+Q)"
              }
              className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition disabled:opacity-45 ${
                isListening
                  ? "border-rose-300 bg-rose-700 text-white animate-pulse"
                  : "border-slate-500 bg-slate-800 text-white hover:border-emerald-300"
              }`}
            >
              {isListening ? (
                <MicOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Mic className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}

          <button
            type="submit"
            disabled={disabled || isAsking || !question.trim()}
            aria-label="Send question to Gemini AI"
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-emerald-400 px-4 text-sm font-bold text-slate-950 transition hover:bg-emerald-300 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span className="sr-only sm:not-sr-only">Ask AI</span>
          </button>
        </div>
      </form>
    </section>
  );
}
