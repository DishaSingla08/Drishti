"use client";

import { Volume2, MapPin, Sparkles, KeyRound, AlertCircle } from "lucide-react";
import type { SceneGraph, SceneRegion } from "@/types/scene";

interface AnalysisPanelProps {
  sceneGraph: SceneGraph | null;
  isAnalyzing: boolean;
  error: { message: string; code?: string } | null;
  focusedRegionId: string | null;
  onSpeakSummary: () => void;
  onJumpToRegion: (region: SceneRegion) => void;
  onOpenSettings: () => void;
  onRetryAnalyze: () => void;
  hasImage: boolean;
}

export function AnalysisPanel({
  sceneGraph,
  isAnalyzing,
  error,
  focusedRegionId,
  onSpeakSummary,
  onJumpToRegion,
  onOpenSettings,
  onRetryAnalyze,
  hasImage,
}: AnalysisPanelProps) {
  if (error) {
    const needsKey = error.code === "NO_API_KEY" || error.code === "INVALID_API_KEY";
    return (
      <section
        aria-label="Analysis status"
        className="rounded-2xl border border-amber-500/50 bg-amber-950/30 p-4"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-3">
            <h2 className="text-sm font-bold text-amber-200">
              {needsKey ? "Gemini API Key Needed for AI Descriptions" : "Analysis Issue"}
            </h2>
            <p className="text-sm leading-relaxed text-amber-100/90">
              {error.message}
            </p>
            {hasImage && needsKey && (
              <p className="text-xs text-slate-300">
                Tip: Even right now, you can move your mouse over the chart or press{" "}
                <kbd className="rounded bg-slate-800 px-1 py-0.5 font-mono">Space</kbd>{" "}
                to hear live <strong>pixel-based musical contours</strong> straight from the image!
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {needsKey && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Gemini API Key
                </button>
              )}
              {hasImage && (
                <button
                  type="button"
                  onClick={onRetryAnalyze}
                  className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-slate-400"
                >
                  Retry Analysis
                </button>
              )}
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (isAnalyzing) {
    return (
      <section
        aria-label="AI Explanation"
        className="rounded-2xl border border-slate-700/80 bg-[#0D1424] p-5"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-amber-300">
          <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
          Analyzing visual with Gemini Vision…
        </div>
        <div className="mt-4 space-y-2.5">
          <div className="h-4 w-3/4 animate-pulse rounded bg-slate-800" />
          <div className="h-3 w-full animate-pulse rounded bg-slate-800" />
          <div className="h-3 w-5/6 animate-pulse rounded bg-slate-800" />
        </div>
      </section>
    );
  }

  if (!sceneGraph) {
    return (
      <section
        aria-label="AI Explanation"
        className="rounded-2xl border border-slate-800 bg-[#0D1424] p-5 text-sm text-slate-300"
      >
        <h2 className="flex items-center gap-2 text-base font-bold text-white">
          <Sparkles className="h-4 w-4 text-sky-400" aria-hidden="true" />
          AI Audio Description
        </h2>
        <p className="mt-2 leading-relaxed text-slate-400">
          Upload, paste (<kbd className="rounded bg-slate-800 px-1 py-0.5 font-mono text-xs">Ctrl+V</kbd>), or generate a sample chart to get a Gemini AI spoken overview, key takeaways, and interactive musical regions.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="AI Explanation and detected regions"
      className="flex flex-col gap-4 rounded-2xl border border-slate-700/80 bg-[#0D1424] p-4"
    >
      {/* Header + Summary */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-sky-500/20 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-sky-300">
              {sceneGraph.type.replace("_", " ")}
            </span>
            <h2 className="mt-1.5 text-lg font-bold leading-snug text-white">
              {sceneGraph.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onSpeakSummary}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-500/60 bg-sky-500/15 px-3 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
            title="Speak summary aloud (S)"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            Read (S)
          </button>
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
          {sceneGraph.summary}
        </p>

        {sceneGraph.axes && (sceneGraph.axes.xLabel || sceneGraph.axes.yLabel) && (
          <div className="mt-2.5 flex flex-wrap gap-2 text-xs text-slate-300">
            {sceneGraph.axes.xLabel && (
              <span className="rounded bg-slate-800 px-2 py-1">
                X: {sceneGraph.axes.xLabel}
                {sceneGraph.axes.xUnit ? ` (${sceneGraph.axes.xUnit})` : ""}
              </span>
            )}
            {sceneGraph.axes.yLabel && (
              <span className="rounded bg-slate-800 px-2 py-1">
                Y: {sceneGraph.axes.yLabel}
                {sceneGraph.axes.yUnit ? ` (${sceneGraph.axes.yUnit})` : ""}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Key Takeaways */}
      {sceneGraph.keyTakeaways.length > 0 && (
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Key Takeaways
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-200">
            {sceneGraph.keyTakeaways.map((tip, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Navigable Regions List */}
      {sceneGraph.regions.length > 0 && (
        <div>
          <h3 className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-400">
            <span>Interactive Regions ({sceneGraph.regions.length})</span>
            <span className="font-normal normal-case text-slate-500">
              Click or press Enter to hear
            </span>
          </h3>
          <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {sceneGraph.regions.map((region) => {
              const active = region.id === focusedRegionId;
              return (
                <li key={region.id}>
                  <button
                    type="button"
                    onClick={() => onJumpToRegion(region)}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                      active
                        ? "border-amber-400 bg-amber-400/15 text-white"
                        : "border-slate-800 bg-slate-900/70 text-slate-200 hover:border-slate-600 hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <MapPin
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? "text-amber-400" : "text-sky-400"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">{region.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-xs text-slate-400">
                      {region.value || region.role.replace("_", " ")}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
