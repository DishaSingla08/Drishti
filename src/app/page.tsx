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
import {
  buildAccessibleTranscript,
  buildTakeawaysSpeech,
} from "@/lib/transcript";
import { AudioControlBar } from "@/components/AudioControlBar";
import { ExplorationCanvas } from "@/components/ExplorationCanvas";
import { AnalysisPanel } from "@/components/AnalysisPanel";
import { QAPanel } from "@/components/QAPanel";
import { SettingsModal } from "@/components/SettingsModal";
import { ShortcutsModal } from "@/components/ShortcutsModal";
import {
  VoiceNavigator,
  describeCurrentLocation,
} from "@/components/VoiceNavigator";

const SESSION_KEY_STORAGE = "drishti_gemini_api_key";

export default function HomePage() {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const qaInputRef = useRef<HTMLInputElement | null>(null);
  const suppressFocusSpeechUntilRef = useRef<number>(0);
  const analysisAbortRef = useRef<AbortController | null>(null);
  const analysisRequestIdRef = useRef<number>(0);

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
  const [explorerFocusCount, setExplorerFocusCount] = useState(0);
  const [liveAnnouncement, setLiveAnnouncement] = useState("");
  const [assertiveAnnouncement, setAssertiveAnnouncement] = useState("");
  const [fontScale, setFontScale] = useState(1);
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [highContrast, setHighContrast] = useState(false);

  // Restore saved visual accessibility preferences on load
  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem("drishti_theme");
      if (savedTheme === "light" || savedTheme === "dark") {
        setTheme(savedTheme);
      }
      const savedContrast = window.localStorage.getItem("drishti_high_contrast");
      if (savedContrast === "true") {
        setHighContrast(true);
      }
    } catch {
      // ignore
    }
  }, []);

  // Sync accessible display preferences to root HTML element
  useEffect(() => {
    document.documentElement.style.setProperty("--app-font-scale", String(fontScale));
  }, [fontScale]);

  useEffect(() => {
    document.documentElement.classList.toggle("light-theme", theme === "light" && !highContrast);
    document.documentElement.classList.toggle("dark", theme === "dark" || highContrast);
    try {
      window.localStorage.setItem("drishti_theme", theme);
    } catch {
      // ignore
    }
  }, [theme, highContrast]);

  useEffect(() => {
    document.documentElement.classList.toggle("high-contrast", highContrast);
    try {
      window.localStorage.setItem("drishti_high_contrast", String(highContrast));
    } catch {
      // ignore
    }
  }, [highContrast]);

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

  const announceAssertive = useCallback((msg: string) => {
    setAssertiveAnnouncement("");
    setTimeout(() => setAssertiveAnnouncement(msg), 20);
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
      // Cancel any previous in-flight analysis so stale boxes can NEVER land on a new image
      analysisAbortRef.current?.abort();
      const controller = new AbortController();
      analysisAbortRef.current = controller;
      const reqId = ++analysisRequestIdRef.current;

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
          signal: controller.signal,
          body: JSON.stringify({
            imageBase64: dataUrl,
            mimeType,
          }),
        });
        if (reqId !== analysisRequestIdRef.current) return;

        const data = (await res.json()) as {
          sceneGraph?: SceneGraph;
          error?: string;
          code?: string;
        };
        if (reqId !== analysisRequestIdRef.current) return;

        if (!res.ok || !data.sceneGraph) {
          setAnalysisError({
            message: data.error || "Could not analyze this image.",
            code: data.code,
          });
          announce(data.error || "Analysis failed.");
          return;
        }

        setSceneGraph(data.sceneGraph);
        // Suppress automatic focus-change speech briefly so the AI summary & takeaways aren't cut off
        suppressFocusSpeechUntilRef.current = performance.now() + 1200;
        setExplorerFocusCount((c) => c + 1);
        const takeawaysPart =
          data.sceneGraph.keyTakeaways.length > 0
            ? ` ${buildTakeawaysSpeech(data.sceneGraph)}`
            : "";
        const readyMsg = `${data.sceneGraph.title}. ${data.sceneGraph.summary}${takeawaysPart} Found ${data.sceneGraph.regions.length} interactive regions. Focus is now on the Interactive Explorer. Press Arrow keys to navigate, N and P to step through regions, or Space for the musical tour.`;
        announce(readyMsg);
        speakText(readyMsg, settings);
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        if (reqId !== analysisRequestIdRef.current) return;
        setAnalysisError({
          message: "Network error while contacting /api/analyze.",
          code: "NETWORK_ERROR",
        });
      } finally {
        if (reqId === analysisRequestIdRef.current) {
          setIsAnalyzing(false);
        }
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
    const takeawaysPart =
      sceneGraph.keyTakeaways.length > 0
        ? ` ${buildTakeawaysSpeech(sceneGraph)}`
        : "";
    const text = `${sceneGraph.title}. ${sceneGraph.summary}${takeawaysPart}`;
    announce(text);
    speakText(text, settings);
  }, [announce, imageDataUrl, sceneGraph, settings]);

  const handleSpeakTakeaways = useCallback(() => {
    if (!sceneGraph) {
      const msg = imageDataUrl
        ? "No key takeaways yet. Wait for Gemini AI analysis to finish."
        : "Upload a chart or diagram first.";
      announce(msg);
      speakText(msg, settings);
      return;
    }
    const text = buildTakeawaysSpeech(sceneGraph);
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

  const stepRegion = useCallback(
    (direction: 1 | -1) => {
      if (!sceneGraph || sceneGraph.regions.length === 0) {
        const msg = "No analyzed regions yet. Upload or generate a chart first.";
        announce(msg);
        speakText(msg, settings);
        return;
      }
      const orderIds =
        sceneGraph.tourOrder.length > 0
          ? sceneGraph.tourOrder
          : sceneGraph.regions.map((r) => r.id);
      const validIds = orderIds.filter((id) =>
        sceneGraph.regions.some((r) => r.id === id)
      );
      if (validIds.length === 0) return;
      const curIdx = focusedRegionId ? validIds.indexOf(focusedRegionId) : -1;
      const nextIdx =
        curIdx === -1
          ? direction === 1
            ? 0
            : validIds.length - 1
          : (curIdx + direction + validIds.length) % validIds.length;
      const target = sceneGraph.regions.find((r) => r.id === validIds[nextIdx]);
      if (target) {
        suppressFocusSpeechUntilRef.current = performance.now() + 500;
        jumpToRegion(target);
        setExplorerFocusCount((c) => c + 1);
      }
    },
    [announce, focusedRegionId, jumpToRegion, sceneGraph, settings]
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

  // Global keyboard shortcuts (complete desktop + headphones keyboard-only workflow)
  useEffect(() => {
    const onGlobalKey = (e: KeyboardEvent) => {
      if (settingsOpen || shortcutsOpen) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName ?? "";
      const isTyping =
        tag === "INPUT" ||
        tag === "TEXTAREA" ||
        tag === "SELECT" ||
        target?.isContentEditable;
      const isNativeInteractive =
        tag === "BUTTON" ||
        tag === "A" ||
        target?.getAttribute("role") === "button";

      if (e.key === "Escape") {
        sonification.stopTour();
        stopSpeaking();
        setIsTourPlaying(false);
        setTourCursor(null);
        announceAssertive("Audio silenced.");
        return;
      }

      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      // Unlock Web Audio cleanly on any keyboard interaction (zero mouse needed)
      sonification.unlock();

      const k = e.key.toLowerCase();

      // Let Space activate focused buttons/links natively; otherwise toggle Audio Tour
      if (e.code === "Space") {
        if (!isNativeInteractive && imageDataUrl) {
          e.preventDefault();
          handleToggleTour();
        }
        return;
      }

      if (k === "e") {
        if (!imageDataUrl) {
          announce("No chart loaded yet. Press U to upload or 1 through 4 to generate a sample chart.");
          return;
        }
        e.preventDefault();
        setExplorerFocusCount((c) => c + 1);
        announce("Interactive explorer focused. Use Arrow keys or N and P to explore.");
      } else if (k === "n" || e.key === "]") {
        e.preventDefault();
        stepRegion(1);
      } else if (k === "p" || e.key === "[") {
        e.preventDefault();
        stepRegion(-1);
      } else if (k === "u") {
        e.preventDefault();
        fileInputRef.current?.click();
      } else if (k === "1") {
        e.preventDefault();
        loadDynamicSample("line_chart");
      } else if (k === "2") {
        e.preventDefault();
        loadDynamicSample("bar_chart");
      } else if (k === "3") {
        e.preventDefault();
        loadDynamicSample("pie_chart");
      } else if (k === "4") {
        e.preventDefault();
        loadDynamicSample("flowchart");
      } else if (k === "r" && imageDataUrl && !isAnalyzing) {
        e.preventDefault();
        void analyzeImage(imageDataUrl, imageMime, imageName);
      } else if (k === "c" && sceneGraph) {
        e.preventDefault();
        const text = buildAccessibleTranscript(sceneGraph);
        void navigator.clipboard
          ?.writeText(text)
          .then(() => {
            announce("Accessible text transcript copied to clipboard.");
            speakText("Transcript copied.", settings);
          })
          .catch(() => announce("Could not copy transcript."));
      } else if (k === "d" && sceneGraph) {
        e.preventDefault();
        const text = buildAccessibleTranscript(sceneGraph);
        const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "drishti-transcript.txt";
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        announce("Downloaded plain text transcript.");
        speakText("Transcript downloaded.", settings);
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
      } else if (k === "g") {
        e.preventDefault();
        const next = !settings.voiceGuide;
        updateSettings({ voiceGuide: next });
        const msg = next
          ? "Voice Guide turned on. Focused controls will be read aloud as you press Tab."
          : "Voice Guide turned off.";
        announce(msg);
        speakText(msg, { ...settings, muted: false }, { interrupt: true });
      } else if (k === "i") {
        e.preventDefault();
        const location = describeCurrentLocation();
        announce(location);
        speakText(location, settings, { interrupt: true });
      } else if (k === "s") {
        e.preventDefault();
        handleSpeakSummary();
      } else if (k === "k") {
        e.preventDefault();
        handleSpeakTakeaways();
      } else if (k === "t") {
        e.preventDefault();
        handleStereoTest();
      } else if (k === "v") {
        e.preventDefault();
        updateSettings({ showOverlay: !settings.showOverlay });
      } else if (k === "l") {
        e.preventDefault();
        setHighContrast(false);
        setTheme((prev) => {
          const next = prev === "dark" ? "light" : "dark";
          const msg =
            next === "light" ? "Light mode turned on." : "Dark mode turned on.";
          announce(msg);
          speakText(msg, settings, { interrupt: true });
          return next;
        });
      } else if (k === "q") {
        e.preventDefault();
        if (e.shiftKey) {
          setVoiceTriggerCount((c) => c + 1);
        } else {
          qaInputRef.current?.focus();
        }
      } else if (k === "h" && !e.shiftKey) {
        e.preventDefault();
        suppressFocusSpeechUntilRef.current = performance.now() + 1200;
        setShortcutsOpen(true);
      } else if (e.key === "?") {
        e.preventDefault();
        suppressFocusSpeechUntilRef.current = performance.now() + 1200;
        setShortcutsOpen(true);
      }
    };

    window.addEventListener("keydown", onGlobalKey);
    return () => window.removeEventListener("keydown", onGlobalKey);
  }, [
    analyzeImage,
    announce,
    announceAssertive,
    handleSpeakSummary,
    handleSpeakTakeaways,
    handleStereoTest,
    handleToggleTour,
    imageDataUrl,
    imageMime,
    imageName,
    isAnalyzing,
    loadDynamicSample,
    sceneGraph,
    settings,
    settingsOpen,
    shortcutsOpen,
    stepRegion,
    updateSettings,
  ]);

  const hasApiKey = hasServerKey || Boolean(sessionApiKey.trim());

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-50">
      {/* Built-in Voice Navigation Guide (reads focused controls as you Tab) */}
      <VoiceNavigator
        settings={settings}
        onAnnounce={announce}
        suppressUntilRef={suppressFocusSpeechUntilRef}
      />

      {/* Screen-reader live regions: polite for navigation, assertive for urgent silence/errors */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {liveAnnouncement}
      </div>
      <div className="sr-only" role="alert" aria-live="assertive" aria-atomic="true">
        {assertiveAnnouncement}
      </div>

      {/* Top Header */}
      <header className="border-b border-slate-700 bg-[#0A101E]/95 backdrop-blur">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-4 px-5 py-3.5">
          <div className="flex items-center gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/drishti-icon.png"
              alt="Drishti logo: an eye formed by a line graph and soundwaves"
              className="h-11 w-11 shrink-0 rounded-xl border border-slate-600/80 bg-[#0E1629] object-cover shadow-lg"
            />
            <div>
              <h1 className="text-xl font-extrabold tracking-tight text-white">
                Drishti
              </h1>
              <p className="text-xs text-slate-200">
                From pixels to perception — charts &amp; diagrams through AI and music
              </p>
            </div>
          </div>

          <nav aria-label="Primary workspace actions" className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              id="chart-file-upload"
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
              aria-label="Upload a chart or diagram image file from your computer"
              className="inline-flex items-center gap-2 rounded-xl bg-sky-400 px-3.5 py-2 text-sm font-bold text-slate-950 transition hover:bg-sky-300"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload Chart Image
            </button>

            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              aria-label="Open keyboard shortcuts guide (H)"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-500 bg-slate-800 px-3 py-2 text-sm font-medium text-white hover:border-sky-300"
            >
              <Keyboard className="h-4 w-4 text-sky-300" aria-hidden="true" />
              Keyboard Shortcuts
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label={
                hasApiKey
                  ? "Gemini API key is configured. Open API key settings"
                  : "No Gemini API key configured. Open API key settings to add one"
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                hasApiKey
                  ? "border-emerald-400 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30"
                  : "border-amber-400 bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
              }`}
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              {hasApiKey ? "Gemini Key Ready" : "Add Gemini API Key"}
            </button>
          </nav>
        </div>
      </header>

      {/* Main Workspace */}
      <main
        id="main-workspace"
        tabIndex={-1}
        className="mx-auto flex max-w-[1440px] flex-col gap-4 px-5 py-5 focus:outline-none"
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
          fontScale={fontScale}
          onChangeFontScale={(next) => {
            setFontScale(next);
            announce(`Text size set to ${Math.round(next * 100)} percent.`);
          }}
          theme={theme}
          onToggleTheme={() => {
            setHighContrast(false);
            setTheme((prev) => {
              const next = prev === "dark" ? "light" : "dark";
              announce(
                next === "light" ? "Light mode turned on." : "Dark mode turned on."
              );
              return next;
            });
          }}
          highContrast={highContrast}
          onToggleHighContrast={() => {
            setHighContrast((prev) => {
              const next = !prev;
              announce(next ? "High contrast mode turned on." : "High contrast mode turned off.");
              return next;
            });
          }}
        />

        {/* Quick Dynamic Generator Toolbar */}
        <section
          aria-labelledby="sample-generator-heading"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-600 bg-[#0A101E] px-4 py-2.5"
        >
          <h2
            id="sample-generator-heading"
            className="flex items-center gap-2 text-xs font-bold text-slate-100"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
            Generate a fresh dynamic test chart (analyzed live by Gemini):
          </h2>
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
                aria-label={`Generate a random ${label.toLowerCase()} image and analyze it with Gemini`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:border-amber-300"
              >
                <Icon className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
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
                aria-label="Re-analyze the current chart image with Gemini AI"
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-500 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:border-sky-300 disabled:opacity-45"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isAnalyzing ? "animate-spin" : ""}`}
                  aria-hidden="true"
                />
                Re-analyze Image
              </button>
            )}
          </div>
        </section>

        {/* Desktop Workspace Layout */}
        {imageDataUrl ? (
          <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
            {/* Left column: Explorer canvas with Ask Gemini filling the space directly below */}
            <div className="flex min-w-0 flex-col gap-5 lg:col-span-8">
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
                focusRequestCount={explorerFocusCount}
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

            {/* Right column: AI description, data table, and interactive regions */}
            <div className="min-w-0 lg:col-span-4">
              <AnalysisPanel
                sceneGraph={sceneGraph}
                isAnalyzing={isAnalyzing}
                error={analysisError}
                focusedRegionId={focusedRegionId}
                onSpeakSummary={handleSpeakSummary}
                onSpeakTakeaways={handleSpeakTakeaways}
                onJumpToRegion={jumpToRegion}
                onOpenSettings={() => setSettingsOpen(true)}
                onRetryAnalyze={() =>
                  void analyzeImage(imageDataUrl, imageMime, imageName)
                }
                hasImage={Boolean(imageDataUrl)}
                onAnnounce={announce}
              />
            </div>
          </div>
        ) : (
          /* Accessible Empty Dropzone */
          <section
            aria-labelledby="dropzone-heading"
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
                ? "border-amber-300 bg-amber-400/15"
                : "border-slate-500 bg-[#0A101E]"
            }`}
          >
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-500/25 to-amber-400/25 ring-1 ring-slate-500">
              <Upload className="h-8 w-8 text-amber-300" aria-hidden="true" />
            </div>
            <h2 id="dropzone-heading" className="mt-5 text-2xl font-bold text-white">
              Put on headphones and load any chart or diagram
            </h2>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-100">
              Upload a PNG, JPG, or WebP file, or press{" "}
              <kbd className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-xs text-amber-200">
                Ctrl + V
              </kbd>{" "}
              to paste a screenshot. Gemini AI maps every region, provides a Braille-ready data table and text transcript, and plays musical pitch and stereo panning across your headphones.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Choose a chart or diagram image file to analyze"
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition hover:bg-amber-300"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Choose Chart Image File
              </button>
              <button
                type="button"
                onClick={handleStereoTest}
                aria-label="Test left, center, and right headphone stereo channels"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-400 bg-slate-800 px-5 py-2.5 text-sm font-semibold text-white hover:border-sky-300"
              >
                <Headphones className="h-4 w-4 text-sky-300" aria-hidden="true" />
                Test Left and Right Audio
              </button>
            </div>
            <p className="mt-6 text-xs text-slate-200">
              To try immediately, use the <strong>Line Chart</strong>, <strong>Bar Chart</strong>, <strong>Pie Chart</strong>, or <strong>Flowchart</strong> buttons above to generate fresh test graphics.
            </p>
          </section>
        )}
      </main>

      <footer className="mt-6 border-t border-slate-700 bg-[#0A101E] px-5 py-4 text-center text-xs text-slate-200">
        <p>
          Drishti supports keyboard navigation, screen readers (NVDA, JAWS, VoiceOver), refreshable Braille transcripts, high-contrast viewing, and resizable text.{" "}
          <button
            type="button"
            onClick={() => setShortcutsOpen(true)}
            className="font-semibold text-amber-300 underline hover:text-amber-200"
          >
            Open keyboard shortcuts guide (H)
          </button>
        </p>
      </footer>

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
        settings={settings}
        onAnnounce={announce}
        suppressFocusSpeechRef={suppressFocusSpeechUntilRef}
      />
    </div>
  );
}
