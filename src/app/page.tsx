"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Upload,
  Headphones,
  Keyboard,
  KeyRound,
  LineChart,
  BarChart3,
  PieChart,
  GitBranch,
  Sparkles,
  RefreshCw,
} from "lucide-react";
import {
  DEFAULT_AUDIO_SETTINGS,
  type AudioSettings,
  type ExploreMode,
  type QATurn,
  type SceneGraph,
  type SceneRegion,
} from "@/types/scene";
import { sonification } from "@/lib/sonification";
import { speakText, stopSpeaking } from "@/lib/speech";
import { imageSampler } from "@/lib/imageSampler";
import { generateSampleImage, type SampleKind } from "@/lib/sampleCharts";
import { AudioControlBar } from "@/components/AudioControlBar";
import { ExplorationCanvas } from "@/components/ExplorationCanvas";
import { AnalysisPanel } from "@/components/AnalysisPanel";
import { QAPanel } from "@/components/QAPanel";
import { SettingsModal } from "@/components/SettingsModal";
import { ShortcutsModal } from "@/components/ShortcutsModal";

const SESSION_KEY_STORAGE = "chordsight_gemini_api_key";

export default function HomePage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qaInputRef = useRef<HTMLInputElement | null>(null);

  const [hasServerKey, setHasServerKey] = useState(false);
  const [modelName, setModelName] = useState("gemini-3.5-flash-lite");
  const [sessionApiKey, setSessionApiKey] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<
    "image/png" | "image/jpeg" | "image/webp" | "image/gif"
  >("image/png");
  const [imageName, setImageName] = useState("");
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [sceneGraph, setSceneGraph] = useState<SceneGraph | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisError, setAnalysisError] = useState<{
    message: string;
    code?: string;
  } | null>(null);

  const [settings, setSettings] = useState<AudioSettings>(DEFAULT_AUDIO_SETTINGS);
  const [exploreMode, setExploreMode] = useState<ExploreMode>("smart");
  const [focusedRegionId, setFocusedRegionId] = useState<string | null>(null);
  const [isTourPlaying, setIsTourPlaying] = useState(false);
  const [tourCursor, setTourCursor] = useState<{
    x: number;
    y: number;
    label: string;
    noteName: string;
    pan: number;
  } | null>(null);

  const [qaHistory, setQaHistory] = useState<QATurn[]>([]);
  const [isAsking, setIsAsking] = useState(false);
  const [voiceTriggerCount, setVoiceTriggerCount] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");

  // Check server Gemini configuration + restore session key
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(SESSION_KEY_STORAGE);
      if (saved) setSessionApiKey(saved);
    } catch {
      // ignore
    }
    fetch("/api/health")
      .then((r) => r.json())
      .then((d: { hasServerKey?: boolean; model?: string }) => {
        setHasServerKey(Boolean(d.hasServerKey));
        if (d.model) setModelName(d.model);
      })
      .catch(() => {});

    return () => {
      sonification.dispose();
    };
  }, []);

  useEffect(() => {
    sonification.applySettings(settings);
  }, [settings]);

  const announce = useCallback((msg: string) => {
    setLiveAnnouncement("");
    setTimeout(() => setLiveAnnouncement(msg), 20);
  }, []);

  const updateSettings = useCallback((patch: Partial<AudioSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (next.muted) {
        stopSpeaking();
        sonification.stopTour();
        setIsTourPlaying(false);
        setTourCursor(null);
      }
      return next;
    });
  }, []);

  const saveSessionKey = useCallback(
    (key: string) => {
      setSessionApiKey(key);
      try {
        if (key) window.sessionStorage.setItem(SESSION_KEY_STORAGE, key);
        else window.sessionStorage.removeItem(SESSION_KEY_STORAGE);
      } catch {
        // ignore
      }
      announce(key ? "Gemini API key saved for this session." : "API key cleared.");
    },
    [announce]
  );

  const analyzeImage = useCallback(
    async (
      dataUrl: string,
      mimeType: "image/png" | "image/jpeg" | "image/webp" | "image/gif",
      labelForSpeech: string,
      overrideKey?: string
    ) => {
      sonification.stopTour();
      setIsTourPlaying(false);
      setTourCursor(null);
      setIsAnalyzing(true);
      setAnalysisError(null);
      setSceneGraph(null);
      setFocusedRegionId(null);
      setQaHistory([]);
      announce(`Analyzing ${labelForSpeech} with Gemini AI.`);

      const activeKey = overrideKey ?? sessionApiKey;
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (activeKey.trim()) {
        headers["x-gemini-api-key"] = activeKey.trim();
      }

      try {
        const res = await fetch("/api/analyze", {
          method: "POST",
          headers,
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType,
          }),
        });
        const data = (await res.json()) as {
          sceneGraph?: SceneGraph;
          error?: string;
          code?: string;
        };

        if (!res.ok || !data.sceneGraph) {
          setAnalysisError({
            message: data.error || "Could not analyze this image.",
            code: data.code,
          });
          announce(data.error || "Analysis failed.");
          return;
        }

        setSceneGraph(data.sceneGraph);
        const readyMsg = `${data.sceneGraph.title}. ${data.sceneGraph.summary} Found ${data.sceneGraph.regions.length} interactive regions. Press Space for the musical tour or move with Arrow keys.`;
        announce(readyMsg);
        speakText(readyMsg, settings);
      } catch {
        setAnalysisError({
          message: "Network error while contacting /api/analyze.",
          code: "NETWORK_ERROR",
        });
      } finally {
        setIsAnalyzing(false);
      }
    },
    [announce, sessionApiKey, settings]
  );

  const loadImageFile = useCallback(
    (file: File) => {
      const supported = [
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
      ] as const;
      const mime = supported.includes(file.type as (typeof supported)[number])
        ? (file.type as (typeof supported)[number])
        : "image/png";

      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = typeof reader.result === "string" ? reader.result : "";
        if (!dataUrl) return;
        setImageDataUrl(dataUrl);
        setImageMime(mime);
        setImageName(file.name || "Uploaded chart");
        void imageSampler.load(dataUrl).catch(() => {});
        void analyzeImage(dataUrl, mime, file.name || "uploaded chart");
      };
      reader.readAsDataURL(file);
    },
    [analyzeImage]
  );

  const loadDynamicSample = useCallback(
    (kind: SampleKind) => {
      sonification.unlock();
      const sample = generateSampleImage(kind);
      setImageDataUrl(sample.dataUrl);
      setImageMime(sample.mimeType);
      setImageName(sample.label);
      void imageSampler.load(sample.dataUrl).catch(() => {});
      void analyzeImage(sample.dataUrl, sample.mimeType, sample.description);
    },
    [analyzeImage]
  );

  // Paste image directly from clipboard (Ctrl+V)
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith("image/")) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            loadImageFile(file);
            return;
          }
        }
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [loadImageFile]);

  const handleToggleTour = useCallback(() => {
    if (!imageDataUrl) return;
    sonification.unlock();

    if (isTourPlaying) {
      sonification.stopTour();
      stopSpeaking();
      setIsTourPlaying(false);
      setTourCursor(null);
      announce("Audio tour stopped.");
      return;
    }

    setIsTourPlaying(true);
    if (sceneGraph) {
      announce("Starting musical audio tour.");
      sonification.startTour(sceneGraph, settings, {
        onStep: (step) => {
          setTourCursor({
            x: step.x,
            y: step.y,
            label: `${step.stepIndex + 1}/${step.totalSteps}: ${step.label}`,
            noteName: step.noteName,
            pan: step.pan,
          });
          if (step.regionId) setFocusedRegionId(step.regionId);
          if (settings.autoSpeakLabels) {
            speakText(step.speakText, settings, { interrupt: true });
          }
        },
        onComplete: () => {
          setIsTourPlaying(false);
          setTourCursor(null);
          announce("Audio tour finished.");
        },
      });
    } else {
      // Dynamic raw pixel sweep works even with NO API key!
      announce("Playing left-to-right visual contour sweep.");
      sonification.startRawPixelSweep(
        (x) => imageSampler.findDominantYInColumn(x),
        settings,
        (x, y, _hz, noteName, pan, intensity) => {
          setTourCursor({
            x,
            y,
            label:
              intensity > 0.2 ? "Scanning visual contour" : "Open background",
            noteName,
            pan,
          });
        },
        () => {
          setIsTourPlaying(false);
          setTourCursor(null);
          announce("Contour sweep finished.");
        }
      );
    }
  }, [announce, imageDataUrl, isTourPlaying, sceneGraph, settings]);

  const handleStereoTest = useCallback(() => {
    sonification.unlock();
    sonification.playStereoTest(settings, (label) => {
      announce(label);
      speakText(label, settings, { interrupt: true });
    });
  }, [announce, settings]);

  const handleSpeakSummary = useCallback(() => {
    if (!sceneGraph) {
      const msg = imageDataUrl
        ? "No AI summary yet. Move your mouse or press Space to hear pixel contours, or add a Gemini API key for full AI explanations."
        : "Upload a chart or diagram first.";
      announce(msg);
      speakText(msg, settings);
      return;
    }
    const text = `${sceneGraph.title}. ${sceneGraph.summary}`;
    announce(text);
    speakText(text, settings);
  }, [announce, imageDataUrl, sceneGraph, settings]);

  const jumpToRegion = useCallback(
    (region: SceneRegion) => {
      sonification.unlock();
      sonification.stopTour();
      setIsTourPlaying(false);
      setTourCursor(null);

      const cx = region.box.x + region.box.w / 2;
      const cy = region.box.y + region.box.h / 2;
      const yPitch = region.valueNormalized ?? 1 - cy;
      sonification.playRoleTone(region.role, cx, yPitch, settings, 0.34);
      setFocusedRegionId(region.id);

      const val = region.value ? `, value ${region.value}` : "";
      const msg = `${region.label}${val}. ${region.description}`;
      announce(msg);
      speakText(msg, settings);
    },
    [announce, settings]
  );

  const jumpToRegionId = useCallback(
    (regionId: string) => {
      const found = sceneGraph?.regions.find((r) => r.id === regionId);
      if (found) jumpToRegion(found);
    },
    [jumpToRegion, sceneGraph]
  );

  const handleAsk = useCallback(
    async (question: string) => {
      if (!imageDataUrl) return;
      const userTurn: QATurn = {
        id: `u_${Date.now()}`,
        role: "user",
        text: question,
        timestamp: new Date().toISOString(),
      };
      setQaHistory((prev) => [...prev, userTurn]);
      setIsAsking(true);

      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };
      if (sessionApiKey.trim()) {
        headers["x-gemini-api-key"] = sessionApiKey.trim();
      }

      try {
        const res = await fetch("/api/ask", {
          method: "POST",
          headers,
          body: JSON.stringify({
            imageBase64: imageDataUrl,
            mimeType: imageMime,
            sceneGraph: sceneGraph ?? undefined,
            question,
            history: qaHistory.slice(-6).map((t) => ({
              role: t.role,
              text: t.text,
            })),
          }),
        });

        const data = (await res.json()) as {
          answer?: string;
          focusRegionId?: string | null;
          error?: string;
          code?: string;
        };

        if (!res.ok || !data.answer) {
          const errText = data.error || "Could not answer that question.";
          setQaHistory((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}`,
              role: "assistant",
              text: errText,
              timestamp: new Date().toISOString(),
            },
          ]);
          announce(errText);
          speakText(errText, settings);
          return;
        }

        const assistantTurn: QATurn = {
          id: `a_${Date.now()}`,
          role: "assistant",
          text: data.answer,
          focusRegionId: data.focusRegionId ?? null,
          timestamp: new Date().toISOString(),
        };
        setQaHistory((prev) => [...prev, assistantTurn]);
        announce(data.answer);
        speakText(data.answer, settings);

        if (data.focusRegionId && sceneGraph) {
          const r = sceneGraph.regions.find((x) => x.id === data.focusRegionId);
          if (r) {
            const cx = r.box.x + r.box.w / 2;
            const cy = r.box.y + r.box.h / 2;
            sonification.playRoleTone(
              r.role,
              cx,
              r.valueNormalized ?? 1 - cy,
              settings,
              0.3
            );
            setFocusedRegionId(r.id);
          }
        }
      } catch {
        const msg = "Network error while asking Gemini.";
        setQaHistory((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: "assistant",
            text: msg,
            timestamp: new Date().toISOString(),
          },
        ]);
        announce(msg);
      } finally {
        setIsAsking(false);
      }
    },
    [announce, imageDataUrl, imageMime, qaHistory, sceneGraph, sessionApiKey, settings]
  );

  // Global keyboard shortcuts (desktop + headphones workflow)
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (settingsOpen || shortcutsOpen) return;
      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;

      if (e.key === "Escape") {
        sonification.stopTour();
        stopSpeaking();
        setIsTourPlaying(false);
        setTourCursor(null);
        announce("Audio silenced.");
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      const k = e.key.toLowerCase();
      if (e.code === "Space" && imageDataUrl) {
        e.preventDefault();
        handleToggleTour();
      } else if (k === "m") {
        e.preventDefault();
        setExploreMode((prev) => {
          const next = prev === "smart" ? "free" : "smart";
          const msg =
            next === "smart"
              ? "Smart Jump mode. Arrow keys hop between elements."
              : "Free Cursor mode. Arrow keys glide across pixels.";
          announce(msg);
          speakText(msg, settings);
          return next;
        });
      } else if (k === "s") {
        e.preventDefault();
        handleSpeakSummary();
      } else if (k === "t") {
        e.preventDefault();
        handleStereoTest();
      } else if (k === "v") {
        e.preventDefault();
        updateSettings({ showOverlay: !settings.showOverlay });
      } else if (k === "q") {
        e.preventDefault();
        if (e.shiftKey) {
          setVoiceTriggerCount((c) => c + 1);
        } else {
          qaInputRef.current?.focus();
        }
      } else if (k === "h" || e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      }
    };

    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [
    announce,
    handleSpeakSummary,
    handleStereoTest,
    handleToggleTour,
    imageDataUrl,
    settings,
    settingsOpen,
    shortcutsOpen,
    updateSettings,
  ]);

  const hasApiKey = hasServerKey || Boolean(sessionApiKey.trim());

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100">
      {/* Screen-reader live region */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>

      {/* Top Header */}
      <header className="border-b border-slate-800/80 bg-[#0A101E]/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-400 to-sky-500 text-slate-950 shadow-lg">
              <Headphones className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                ChordSight
              </h1>
              <p className="text-xs text-slate-400">
                Hear charts &amp; diagrams through Gemini AI and spatial music
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) loadImageFile(file);
                e.target.value = "";
              }}
            />

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-3.5 py-2 text-sm font-bold text-slate-950 transition hover:bg-sky-400"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload Image
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-800/80 px-3 py-2 text-sm font-medium text-slate-200 hover:border-sky-400"
              title="Keyboard shortcuts (H)"
            >
              <Keyboard className="h-4 w-4 text-sky-400" aria-hidden="true" />
              Shortcuts
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                hasApiKey
                  ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                  : "border-amber-500/70 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25"
              }`}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {hasApiKey ? "Gemini Ready" : "Set API Key"}
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main
        id="main-workspace"
        className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-5"
      >
        {/* Persistent Audio Console */}
        <AudioControlBar
          settings={settings}
          onUpdateSettings={updateSettings}
          exploreMode={exploreMode}
          onToggleExploreMode={() => {
            const next = exploreMode === "smart" ? "free" : "smart";
            setExploreMode(next);
            const msg =
              next === "smart"
                ? "Smart Jump mode enabled."
                : "Free Cursor mode enabled.";
            announce(msg);
            speakText(msg, settings);
          }}
          isTourPlaying={isTourPlaying}
          onToggleTour={handleToggleTour}
          onStereoTest={handleStereoTest}
          hasImage={Boolean(imageDataUrl)}
        />

        {/* Quick Dynamic Generator Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0A101E] px-4 py-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-300">
            <Sparkles className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Generate fresh dynamic test graphic (analyzed live via Gemini):
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { kind: "line_chart", label: "Line Chart", Icon: LineChart },
                { kind: "bar_chart", label: "Bar Chart", Icon: BarChart3 },
                { kind: "pie_chart", label: "Pie Chart", Icon: PieChart },
                { kind: "flowchart", label: "Flowchart", Icon: GitBranch },
              ] as const
            ).map(({ kind, label, Icon }) => (
              <button
                key={kind}
                type="button"
                onClick={() => loadDynamicSample(kind)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-semibold text-slate-100 transition hover:border-amber-400 hover:bg-slate-800"
              >
                <Icon className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                {label}
              </button>
            ))}
            {imageDataUrl && (
              <button
                type="button"
                onClick={() =>
                  void analyzeImage(imageDataUrl, imageMime, imageName)
                }
                disabled={isAnalyzing}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:border-sky-400 hover:text-white disabled:opacity-40"
                title="Re-run Gemini Vision analysis on current image"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isAnalyzing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Re-analyze
              </button>
            )}
          </div>
        </div>

        {/* Two-Column Desktop Layout */}
        {imageDataUrl ? (
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="lg:col-span-8">
              <ExplorationCanvas
                imageDataUrl={imageDataUrl}
                imageName={imageName}
                sceneGraph={sceneGraph}
                isAnalyzing={isAnalyzing}
                settings={settings}
                exploreMode={exploreMode}
                focusedRegionId={focusedRegionId}
                onFocusRegion={setFocusedRegionId}
                tourCursor={tourCursor}
                onAnnounce={announce}
              />
            </div>

            <div className="flex flex-col gap-4 lg:col-span-4">
              <AnalysisPanel
                sceneGraph={sceneGraph}
                isAnalyzing={isAnalyzing}
                error={analysisError}
                focusedRegionId={focusedRegionId}
                onSpeakSummary={handleSpeakSummary}
                onJumpToRegion={jumpToRegion}
                onOpenSettings={() => setSettingsOpen(true)}
                onRetryAnalyze={() =>
                  void analyzeImage(imageDataUrl, imageMime, imageName)
                }
                hasImage={Boolean(imageDataUrl)}
              />
              <QAPanel
                inputRef={qaInputRef}
                sceneGraph={sceneGraph}
                history={qaHistory}
                isAsking={isAsking}
                onAsk={handleAsk}
                onJumpToRegionId={jumpToRegionId}
                disabled={isAnalyzing}
                voiceTriggerCount={voiceTriggerCount}
              />
            </div>
          </div>
        ) : (
          /* Accessible Empty Dropzone */
          <section
            aria-label="Upload chart or diagram"
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingFile(true);
            }}
            onDragLeave={() => setIsDraggingFile(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingFile(false);
              const file = e.dataTransfer.files?.[0];
              if (file && file.type.startsWith("image/")) {
                loadImageFile(file);
              }
            }}
            className={`stage-grid flex min-h-[420px] flex-col items-center justify-center rounded-3xl border-2 border-dashed p-10 text-center transition ${
              isDraggingFile
                ? "border-amber-400 bg-amber-400/10"
                : "border-slate-700 bg-[#0A101E]"
            }`}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/20 to-amber-400/20 ring-1 ring-slate-700">
              <Upload className="h-8 w-8 text-amber-300" aria-hidden="true" />
            </div>
            <h2 className="mt-5 text-2xl font-bold text-white">
              Put on headphones &amp; drop any chart or diagram here
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
              Upload a PNG, JPG, or WebP — or press{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-amber-300">
                Ctrl + V
              </kbd>{" "}
              to paste a screenshot. Gemini AI maps every element and ChordSight turns height into musical pitch, left-to-right into stereo panning, and shapes into distinct instrument sounds.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Choose Chart Image
              </button>
              <button
                type="button"
                onClick={handleStereoTest}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-slate-100 hover:border-sky-400"
              >
                <Headphones className="h-4 w-4 text-sky-400" aria-hidden="true" />
                Test Left / Right Audio
              </button>
            </div>
            <p className="mt-6 text-xs text-slate-400">
              Want to try immediately? Use the <strong>Line Chart</strong>, <strong>Bar Chart</strong>, <strong>Pie Chart</strong>, or <strong>Flowchart</strong> buttons above to generate brand-new dynamic graphics.
            </p>
          </section>
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        hasServerKey={hasServerKey}
        modelName={modelName}
        sessionApiKey={sessionApiKey}
        onSaveSessionKey={saveSessionKey}
      />

      <ShortcutsModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
    </div>
  );
}
