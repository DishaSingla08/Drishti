"use client";

import { useState } from "react";
import {
  Volume2,
  MapPin,
  Sparkles,
  KeyRound,
  AlertCircle,
  Copy,
  Check,
  Download,
  Table2,
  ListOrdered,
} from "lucide-react";
import type { SceneGraph, SceneRegion } from "@/types/scene";
import { buildAccessibleTranscript } from "@/lib/transcript";

interface AnalysisPanelProps {
  sceneGraph: SceneGraph | null;
  isAnalyzing: boolean;
  error: { message: string; code?: string } | null;
  focusedRegionId: string | null;
  onSpeakSummary: () => void;
  onSpeakTakeaways: () => void;
  onJumpToRegion: (region: SceneRegion) => void;
  onOpenSettings: () => void;
  onRetryAnalyze: () => void;
  hasImage: boolean;
  onAnnounce: (msg: string) => void;
}

export function AnalysisPanel({
  sceneGraph,
  isAnalyzing,
  error,
  focusedRegionId,
  onSpeakSummary,
  onSpeakTakeaways,
  onJumpToRegion,
  onOpenSettings,
  onRetryAnalyze,
  hasImage,
  onAnnounce,
}: AnalysisPanelProps) {
  const [copied, setCopied] = useState(false);

  const handleCopyTranscript = async () => {
    if (!sceneGraph) return;
    const text = buildAccessibleTranscript(sceneGraph);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      onAnnounce("Accessible text transcript copied to clipboard.");
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onAnnounce("Could not copy transcript to clipboard.");
    }
  };

  const handleDownloadTranscript = () => {
    if (!sceneGraph) return;
    const text = buildAccessibleTranscript(sceneGraph);
    const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const slug = sceneGraph.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");
    a.href = url;
    a.download = `${slug || "chart"}-transcript.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onAnnounce("Downloaded plain text transcript.");
  };

  if (error) {
    const needsKey = error.code === "NO_API_KEY" || error.code === "INVALID_API_KEY";
    return (
      <section
        id="ai-description"
        tabIndex={-1}
        aria-labelledby="analysis-error-heading"
        role="alert"
        className="rounded-2xl border-2 border-amber-400 bg-amber-950/40 p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
          <div className="min-w-0 flex-1 space-y-3">
            <h2 id="analysis-error-heading" className="text-base font-bold text-amber-100">
              {needsKey ? "Gemini API Key Needed for AI Descriptions" : "Analysis Error"}
            </h2>
            <p className="text-sm leading-relaxed text-white">{error.message}</p>
            {hasImage && needsKey && (
              <p className="text-xs text-slate-100">
                You can still move your mouse or press{" "}
                <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-amber-200">
                  Space
                </kbd>{" "}
                to hear live pixel contours from the image.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              {needsKey && (
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
                >
                  <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
                  Open Gemini API Key Settings
                </button>
              )}
              {hasImage && (
                <button
                  type="button"
                  onClick={onRetryAnalyze}
                  className="rounded-lg border border-slate-400 bg-slate-800 px-3 py-2 text-xs font-semibold text-white hover:border-amber-300"
                >
                  Retry Gemini Analysis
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
        id="ai-description"
        tabIndex={-1}
        aria-labelledby="analysis-loading-heading"
        aria-busy="true"
        className="rounded-2xl border border-slate-600 bg-[#0D1424] p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        <h2
          id="analysis-loading-heading"
          className="flex items-center gap-2 text-base font-bold text-amber-200"
        >
          <Sparkles className="h-4 w-4 animate-pulse" aria-hidden="true" />
          Analyzing visual with Gemini Vision…
        </h2>
        <p className="mt-2 text-sm text-slate-200">
          Creating spoken summary, interactive regions, and Braille-friendly data transcript.
        </p>
      </section>
    );
  }

  if (!sceneGraph) {
    return (
      <section
        id="ai-description"
        tabIndex={-1}
        aria-labelledby="analysis-empty-heading"
        className="rounded-2xl border border-slate-600 bg-[#0D1424] p-5 text-sm text-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        <h2
          id="analysis-empty-heading"
          className="flex items-center gap-2 text-base font-bold text-white"
        >
          <Sparkles className="h-4 w-4 text-sky-300" aria-hidden="true" />
          AI Audio Description &amp; Transcript
        </h2>
        <p className="mt-2 leading-relaxed text-slate-200">
          Upload, paste (<kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-amber-200">Ctrl+V</kbd>), or generate a sample chart to receive a spoken summary, key takeaways, a readable data table, and interactive musical regions.
        </p>
      </section>
    );
  }

  const regionMap = new Map(sceneGraph.regions.map((r) => [r.id, r]));
  const hasConnections = sceneGraph.regions.some((r) => r.connectionsTo.length > 0);

  return (
    <section
      id="ai-description"
      tabIndex={-1}
      aria-labelledby="analysis-title-heading"
      className="flex flex-col gap-4 rounded-2xl border border-slate-600 bg-[#0D1424] p-4 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
    >
      {/* Header + Summary */}
      <div>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <span className="inline-block rounded-full bg-sky-500/25 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-sky-100">
              {sceneGraph.type.replace("_", " ")}
            </span>
            <h2
              id="analysis-title-heading"
              className="mt-1.5 text-lg font-bold leading-snug text-white"
            >
              {sceneGraph.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onSpeakSummary}
            aria-label="Read AI summary aloud (S)"
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-sky-400 bg-sky-500/20 px-3 py-2 text-xs font-semibold text-sky-100 transition hover:bg-sky-500/30"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            Read Summary (S)
          </button>
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-100">
          {sceneGraph.summary}
        </p>

        {/* Transcript Actions (Step 3: complete text alternative for audio/music) */}
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void handleCopyTranscript()}
            aria-label="Copy accessible plain text transcript to clipboard"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:border-amber-300"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-300" aria-hidden="true" />
                Transcript Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
                Copy Text Transcript
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleDownloadTranscript}
            aria-label="Download accessible plain text transcript as a .txt file"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white hover:border-sky-300"
          >
            <Download className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            Download Transcript (.txt)
          </button>
        </div>

        {sceneGraph.axes && (sceneGraph.axes.xLabel || sceneGraph.axes.yLabel) && (
          <div className="mt-3 flex flex-wrap gap-2 text-xs text-slate-100">
            {sceneGraph.axes.xLabel && (
              <span className="rounded border border-slate-600 bg-slate-900 px-2 py-1">
                Horizontal Axis (X): {sceneGraph.axes.xLabel}
                {sceneGraph.axes.xUnit ? ` (${sceneGraph.axes.xUnit})` : ""}
              </span>
            )}
            {sceneGraph.axes.yLabel && (
              <span className="rounded border border-slate-600 bg-slate-900 px-2 py-1">
                Vertical Axis (Y): {sceneGraph.axes.yLabel}
                {sceneGraph.axes.yUnit ? ` (${sceneGraph.axes.yUnit})` : ""}
              </span>
            )}
          </div>
        )}
      </div>

      {/* Key Takeaways */}
      {sceneGraph.keyTakeaways.length > 0 && (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-amber-200">
              Key Takeaways
            </h3>
            <button
              type="button"
              onClick={onSpeakTakeaways}
              aria-label="Read key takeaways aloud (K)"
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/70 bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-100 transition hover:bg-amber-500/25"
            >
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
              Read Takeaways (K)
            </button>
          </div>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-100">
            {sceneGraph.keyTakeaways.map((tip, i) => (
              <li key={i} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-300" aria-hidden="true" />
                <span>{tip}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Accessible HTML Data Table for Screen Readers & Refreshable Braille Displays */}
      {sceneGraph.series.length > 0 && (
        <div className="space-y-3">
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-200">
            <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
            Accessible Data Table
          </h3>
          {sceneGraph.series.map((s, idx) => (
            <div key={idx} className="overflow-x-auto rounded-xl border border-slate-600">
              <table className="w-full border-collapse text-left text-xs text-slate-100">
                <caption className="bg-slate-900 px-3 py-2 text-left font-bold text-white">
                  {s.name}
                </caption>
                <thead className="bg-slate-800 text-slate-100">
                  <tr>
                    <th scope="col" className="border-b border-slate-600 px-3 py-2 font-bold">
                      Label
                    </th>
                    <th scope="col" className="border-b border-slate-600 px-3 py-2 text-right font-bold">
                      Value
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {s.points.map((pt, pIdx) => (
                    <tr key={pIdx} className="odd:bg-slate-950/60">
                      <th scope="row" className="px-3 py-1.5 font-medium text-white">
                        {pt.label}
                      </th>
                      <td className="px-3 py-1.5 text-right font-mono text-amber-200">
                        {pt.valueText}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ))}
        </div>
      )}

      {/* Ordered Flow Transcript for Flowcharts & Structural Diagrams */}
      {hasConnections && sceneGraph.tourOrder.length > 0 && (
        <div>
          <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-200">
            <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
            Step-by-Step Flow Transcript
          </h3>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 text-sm text-slate-100">
            {sceneGraph.tourOrder.map((id) => {
              const r = regionMap.get(id);
              if (!r) return null;
              const targets = r.connectionsTo
                .map((tid) => regionMap.get(tid)?.label)
                .filter(Boolean);
              return (
                <li key={id}>
                  <strong className="text-white">{r.label}</strong>
                  {targets.length > 0 && (
                    <span className="text-slate-200">
                      {" "}leads to {targets.join(" and ")}
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}

      {/* Navigable Regions List */}
      {sceneGraph.regions.length > 0 && (
        <div>
          <h3 className="flex flex-wrap items-center justify-between gap-1 text-xs font-bold uppercase tracking-wider text-slate-200">
            <span>Interactive Regions ({sceneGraph.regions.length})</span>
            <span className="font-normal normal-case text-slate-300">
              Activate any item to hear it
            </span>
          </h3>
          <ul className="mt-2 max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {sceneGraph.regions.map((region) => {
              const active = region.id === focusedRegionId;
              return (
                <li key={region.id}>
                  <button
                    type="button"
                    aria-current={active ? "true" : undefined}
                    onClick={() => onJumpToRegion(region)}
                    aria-label={`Jump to and hear ${region.label}${
                      region.value ? `, value ${region.value}` : ""
                    }, type ${region.role.replace("_", " ")}`}
                    className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left text-sm transition ${
                      active
                        ? "border-amber-300 bg-amber-400/20 text-white"
                        : "border-slate-700 bg-slate-900 text-slate-100 hover:border-sky-300 hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <MapPin
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? "text-amber-300" : "text-sky-300"
                        }`}
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium">{region.label}</span>
                    </span>
                    <span className="shrink-0 font-mono text-xs text-slate-200">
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
