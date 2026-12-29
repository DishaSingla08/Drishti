"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Headphones, Sparkles, Compass, Loader2 } from "lucide-react";
import type {
  AudioSettings,
  CursorTelemetry,
  ExploreMode,
  RegionRole,
  SceneGraph,
  SceneRegion,
} from "@/types/scene";
import { mapNormToPitch, mapXToPan, sonification } from "@/lib/sonification";
import { imageSampler } from "@/lib/imageSampler";
import { speakText } from "@/lib/speech";

interface ExplorationCanvasProps {
  imageDataUrl: string;
  imageName: string;
  sceneGraph: SceneGraph | null;
  isAnalyzing: boolean;
  settings: AudioSettings;
  exploreMode: ExploreMode;
  focusedRegionId: string | null;
  onFocusRegion: (regionId: string | null) => void;
  tourCursor: { x: number; y: number; label: string; noteName: string; pan: number } | null;
  onAnnounce: (text: string) => void;
  focusRequestCount?: number;
}

const ROLE_COLORS: Record<RegionRole, string> = {
  bar: "#38BDF8",
  data_point: "#F59E0B",
  line: "#38BDF8",
  slice: "#A78BFA",
  node: "#34D399",
  decision: "#FBBF24",
  start_end: "#2DD4BF",
  edge: "#94A3B8",
  title: "#E2E8F0",
  axis: "#64748B",
  legend: "#94A3B8",
  other: "#60A5FA",
};

function describePan(pan: number): string {
  if (pan < -0.5) return "Far left";
  if (pan < -0.18) return "Left";
  if (pan > 0.5) return "Far right";
  if (pan > 0.18) return "Right";
  return "Center";
}

function findRegionAt(regions: SceneRegion[], x: number, y: number): SceneRegion | null {
  // Prefer smallest overlapping interactive region (so a peak/bar beats a wide container)
  const hits = regions.filter(
    (r) =>
      x >= r.box.x &&
      x <= r.box.x + r.box.w &&
      y >= r.box.y &&
      y <= r.box.y + r.box.h
  );
  if (hits.length === 0) return null;
  hits.sort((a, b) => a.box.w * a.box.h - b.box.w * b.box.h);
  return hits[0];
}

export function ExplorationCanvas({
  imageDataUrl,
  imageName,
  sceneGraph,
  isAnalyzing,
  settings,
  exploreMode,
  focusedRegionId,
  onFocusRegion,
  tourCursor,
  onAnnounce,
  focusRequestCount = 0,
}: ExplorationCanvasProps) {
  const stageRef = useRef<HTMLDivElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const lastHoveredRegionRef = useRef<string | null>(null);
  const lastSpeakTimeRef = useRef<number>(0);

  // Move keyboard focus directly into the chart explorer when requested or after analysis
  useEffect(() => {
    if (focusRequestCount > 0) {
      stageRef.current?.focus();
    }
  }, [focusRequestCount]);

  const [cursor, setCursor] = useState<{ x: number; y: number } | null>(null);
  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [telemetry, setTelemetry] = useState<CursorTelemetry>({
    x: 0.5,
    y: 0.5,
    pitchHz: 261.63,
    noteName: "C4",
    pan: 0,
    activeLabel: "Move mouse or press Arrow keys to explore",
    activeRole: "empty",
    inkIntensity: 0,
  });

  // Load image into pixel sampler, reset stale cursor, and read natural dimensions whenever image changes
  useEffect(() => {
    setCursor(null);
    lastHoveredRegionRef.current = null;
    void imageSampler.load(imageDataUrl).catch(() => {});
    const imgEl = imgRef.current;
    if (imgEl && imgEl.complete && imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
      setNaturalSize({ w: imgEl.naturalWidth, h: imgEl.naturalHeight });
    } else {
      setNaturalSize(null);
    }
  }, [imageDataUrl]);

  // Stop hover drone when leaving stage or muting
  useEffect(() => {
    if (settings.muted) sonification.stopHoverTone();
  }, [settings.muted]);

  const speakRegion = useCallback(
    (region: SceneRegion, includeConnections = false) => {
      const valueText = region.value ? `, value ${region.value}` : "";
      let speech = `${region.label}${valueText}.`;
      if (includeConnections) {
        if (region.description) speech += ` ${region.description}`;
        if (region.connectionsTo.length > 0 && sceneGraph) {
          const targets = region.connectionsTo
            .map((id) => sceneGraph.regions.find((r) => r.id === id)?.label)
            .filter(Boolean);
          if (targets.length > 0) {
            speech += ` Connects to: ${targets.join(", ")}.`;
          }
        }
      }
      onAnnounce(speech);
      if (settings.autoSpeakLabels || includeConnections) {
        speakText(speech, settings);
      }
    },
    [onAnnounce, sceneGraph, settings]
  );

  const processPoint = useCallback(
    (xNorm: number, yNorm: number, triggerSpeak: boolean) => {
      const clampedX = Math.max(0, Math.min(1, xNorm));
      const clampedY = Math.max(0, Math.min(1, yNorm));
      setCursor({ x: clampedX, y: clampedY });

      // Boundary feedback when nearing outer edge of chart
      if (clampedX <= 0.015 || clampedX >= 0.985 || clampedY <= 0.015 || clampedY >= 0.985) {
        sonification.playBoundaryTick(clampedX, settings, true);
      }

      const pixel = imageSampler.sampleAt(clampedX, clampedY);
      const region = sceneGraph
        ? findRegionAt(sceneGraph.regions, clampedX, clampedY)
        : null;

      if (region) {
        const pitchInput = region.valueNormalized ?? 1 - clampedY;
        const enteredNew = lastHoveredRegionRef.current !== region.id;
        lastHoveredRegionRef.current = region.id;

        if (enteredNew) {
          const tone = sonification.playRoleTone(
            region.role,
            clampedX,
            pitchInput,
            settings,
            0.26
          );
          onFocusRegion(region.id);
          setTelemetry({
            x: clampedX,
            y: clampedY,
            pitchHz: tone.hz,
            noteName: tone.noteName,
            pan: tone.pan,
            activeLabel: region.value ? `${region.label} (${region.value})` : region.label,
            activeRole: region.role,
            inkIntensity: pixel.intensity,
          });

          const now = performance.now();
          if (triggerSpeak && now - lastSpeakTimeRef.current > 240) {
            lastSpeakTimeRef.current = now;
            speakRegion(region, false);
          }
        } else if (settings.pixelSonification) {
          // Subtle continuous pitch feedback while moving inside the region
          const tone = sonification.updateHoverTone(
            clampedX,
            pitchInput,
            Math.max(0.28, pixel.intensity),
            settings
          );
          setTelemetry((prev) => ({
            ...prev,
            x: clampedX,
            y: clampedY,
            pitchHz: tone.hz,
            noteName: tone.noteName,
            pan: tone.pan,
            inkIntensity: pixel.intensity,
          }));
        }
      } else {
        if (lastHoveredRegionRef.current !== null) {
          sonification.playBoundaryTick(clampedX, settings, false);
          lastHoveredRegionRef.current = null;
        }
        const yPitch = 1 - clampedY;
        if (settings.pixelSonification) {
          const tone = sonification.updateHoverTone(
            clampedX,
            yPitch,
            pixel.intensity,
            settings
          );
          setTelemetry({
            x: clampedX,
            y: clampedY,
            pitchHz: tone.hz,
            noteName: tone.noteName,
            pan: tone.pan,
            activeLabel:
              pixel.intensity > 0.28
                ? "Over visual stroke / shape"
                : "Empty background",
            activeRole: pixel.intensity > 0.28 ? "pixel" : "empty",
            inkIntensity: pixel.intensity,
          });
        } else {
          sonification.stopHoverTone();
          const { hz, noteName } = mapNormToPitch(yPitch, settings.scale);
          setTelemetry({
            x: clampedX,
            y: clampedY,
            pitchHz: hz,
            noteName,
            pan: mapXToPan(clampedX),
            activeLabel: "Empty background",
            activeRole: "empty",
            inkIntensity: pixel.intensity,
          });
        }
      }
    },
    [onFocusRegion, sceneGraph, settings, speakRegion]
  );

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const imgEl = imgRef.current;
    if (!imgEl || sonification.tourRunning) return;
    const rect = imgEl.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    sonification.unlock();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (x < -0.02 || x > 1.02 || y < -0.02 || y > 1.02) return;
    processPoint(x, y, true);
  };

  const handlePointerLeave = () => {
    lastHoveredRegionRef.current = null;
    sonification.stopHoverTone();
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const imgEl = imgRef.current;
    if (!imgEl) return;
    sonification.unlock();
    const rect = imgEl.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    stageRef.current?.focus();

    const region = sceneGraph ? findRegionAt(sceneGraph.regions, x, y) : null;
    if (region) {
      const pitchInput = region.valueNormalized ?? 1 - y;
      sonification.playRoleTone(region.role, x, pitchInput, settings, 0.36);
      onFocusRegion(region.id);
      setCursor({ x, y });
      speakRegion(region, true);
    } else {
      const pixel = imageSampler.sampleAt(x, y);
      sonification.playRoleTone(
        "other",
        x,
        1 - y,
        settings,
        pixel.intensity > 0.2 ? 0.25 : 0.14
      );
      processPoint(x, y, false);
    }
  };

  const jumpToRegion = useCallback(
    (target: SceneRegion, announceConnection = false) => {
      const cx = target.box.x + target.box.w / 2;
      const cy = target.box.y + target.box.h / 2;
      const pitchInput = target.valueNormalized ?? 1 - cy;
      sonification.stopHoverTone();
      const tone = sonification.playRoleTone(
        target.role,
        cx,
        pitchInput,
        settings,
        0.34
      );
      if (announceConnection) {
        sonification.playConnectionChime(cx, settings);
      }
      onFocusRegion(target.id);
      lastHoveredRegionRef.current = target.id;
      setCursor({ x: cx, y: cy });
      setTelemetry({
        x: cx,
        y: cy,
        pitchHz: tone.hz,
        noteName: tone.noteName,
        pan: tone.pan,
        activeLabel: target.value ? `${target.label} (${target.value})` : target.label,
        activeRole: target.role,
        inkIntensity: 0.9,
      });
      speakRegion(target, true);
    },
    [onFocusRegion, settings, speakRegion]
  );

  // Keyboard navigation directly on the focused exploration stage
  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const arrows = ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];
    if (arrows.includes(e.key)) {
      e.preventDefault();
      sonification.unlock();

      if (exploreMode === "free" || !sceneGraph || sceneGraph.regions.length === 0) {
        const step = e.shiftKey ? 0.08 : 0.035;
        const curr = cursor ?? { x: 0.5, y: 0.5 };
        let nx = curr.x;
        let ny = curr.y;
        if (e.key === "ArrowLeft") nx -= step;
        if (e.key === "ArrowRight") nx += step;
        if (e.key === "ArrowUp") ny -= step;
        if (e.key === "ArrowDown") ny += step;
        if (nx < 0 || nx > 1 || ny < 0 || ny > 1) {
          sonification.playBoundaryTick(Math.max(0, Math.min(1, nx)), settings, true);
        }
        processPoint(nx, ny, true);
        return;
      }

      // Smart Jump Mode: jump to best region in the pressed direction
      const navigable = sceneGraph.regions.filter((r) => r.role !== "edge");
      if (navigable.length === 0) return;

      const current = navigable.find((r) => r.id === focusedRegionId);
      if (!current) {
        const firstId = sceneGraph.tourOrder[0];
        const first = navigable.find((r) => r.id === firstId) ?? navigable[0];
        jumpToRegion(first);
        return;
      }

      const cx = current.box.x + current.box.w / 2;
      const cy = current.box.y + current.box.h / 2;

      let best: SceneRegion | null = null;
      let bestScore = Infinity;
      for (const candidate of navigable) {
        if (candidate.id === current.id) continue;
        const tx = candidate.box.x + candidate.box.w / 2;
        const ty = candidate.box.y + candidate.box.h / 2;
        const dx = tx - cx;
        const dy = ty - cy;

        let inDir = false;
        let primary = 0;
        let cross = 0;
        if (e.key === "ArrowRight" && dx > 0.025) {
          inDir = true;
          primary = dx;
          cross = Math.abs(dy);
        } else if (e.key === "ArrowLeft" && dx < -0.025) {
          inDir = true;
          primary = -dx;
          cross = Math.abs(dy);
        } else if (e.key === "ArrowDown" && dy > 0.025) {
          inDir = true;
          primary = dy;
          cross = Math.abs(dx);
        } else if (e.key === "ArrowUp" && dy < -0.025) {
          inDir = true;
          primary = -dy;
          cross = Math.abs(dx);
        }

        if (inDir) {
          const score = primary + cross * 1.45;
          if (score < bestScore) {
            bestScore = score;
            best = candidate;
          }
        }
      }

      if (best) {
        const isConnected = current.connectionsTo.includes(best.id);
        jumpToRegion(best, isConnected);
      } else {
        sonification.playBoundaryTick(cx, settings, true);
        const edgeWord = e.key.replace("Arrow", "").toLowerCase();
        onAnnounce(`No further element ${edgeWord}.`);
        speakText(`Edge on the ${edgeWord}`, settings);
      }
      return;
    }

    if (e.key === "Enter" && sceneGraph && focusedRegionId) {
      e.preventDefault();
      const region = sceneGraph.regions.find((r) => r.id === focusedRegionId);
      if (region) jumpToRegion(region);
    }
  };

  const activeCursor = tourCursor
    ? { x: tourCursor.x, y: tourCursor.y }
    : cursor;
  const activeNote = tourCursor ? tourCursor.noteName : telemetry.noteName;
  const activePan = tourCursor ? tourCursor.pan : telemetry.pan;
  const activeLabel = tourCursor ? tourCursor.label : telemetry.activeLabel;

  const focusedRegion =
    sceneGraph?.regions.find((r) => r.id === focusedRegionId) ?? null;

  return (
    <section
      aria-labelledby="explorer-heading"
      className="flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="explorer-heading" className="text-base font-bold text-white">
          Interactive Explorer
        </h2>
        <p id="explorer-help" className="text-xs text-slate-200">
          Press Arrow keys to navigate, Enter for full details, or Space for the musical tour.
        </p>
      </div>

      {/* Main Interactive Exploration Stage */}
      <div
        id="chart-explorer"
        ref={stageRef}
        tabIndex={0}
        role="region"
        aria-roledescription="interactive musical explorer"
        aria-labelledby="explorer-heading"
        aria-describedby="explorer-help"
        onKeyDown={handleKeyDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
        onClick={handleClick}
        className="stage-grid relative flex min-h-[420px] select-none items-center justify-center overflow-hidden rounded-2xl border-2 border-slate-600 bg-[#0A101E] p-4 shadow-2xl transition focus-visible:border-amber-300"
      >
        <div
          className="relative max-w-full"
          style={
            naturalSize && naturalSize.h > 0
              ? {
                  aspectRatio: `${naturalSize.w} / ${naturalSize.h}`,
                  width: `min(100%, calc(64vh * ${naturalSize.w / naturalSize.h}))`,
                }
              : { width: "100%" }
          }
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            ref={imgRef}
            src={imageDataUrl}
            alt={sceneGraph ? `${sceneGraph.title}. ${sceneGraph.summary}` : imageName}
            draggable={false}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                setNaturalSize({ w: img.naturalWidth, h: img.naturalHeight });
              }
            }}
            className="block h-full w-full rounded-xl bg-white shadow-lg"
          />

          {/* High-contrast, color-blind-safe SVG region overlay (dark outer halo pops on white charts!) */}
          {settings.showOverlay && sceneGraph && (
            <svg
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 h-full w-full rounded-xl"
              viewBox="0 0 1000 1000"
              preserveAspectRatio="none"
            >
              {/* Connection arrows for diagrams */}
              {sceneGraph.regions.map((r) =>
                r.connectionsTo.map((targetId) => {
                  const target = sceneGraph.regions.find((t) => t.id === targetId);
                  if (!target) return null;
                  const isHighlighted =
                    focusedRegionId === r.id || focusedRegionId === target.id;
                  const x1 = (r.box.x + r.box.w / 2) * 1000;
                  const y1 = (r.box.y + r.box.h / 2) * 1000;
                  const x2 = (target.box.x + target.box.w / 2) * 1000;
                  const y2 = (target.box.y + target.box.h / 2) * 1000;
                  return (
                    <g key={`${r.id}->${target.id}`}>
                      {/* Dark outer halo for contrast on light images */}
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke="#020617"
                        strokeOpacity={isHighlighted ? 0.9 : 0.45}
                        strokeWidth={isHighlighted ? 9 : 5}
                        strokeDasharray={isHighlighted ? undefined : "12 8"}
                      />
                      <line
                        x1={x1}
                        y1={y1}
                        x2={x2}
                        y2={y2}
                        stroke={isHighlighted ? "#FDE047" : "#0284C7"}
                        strokeOpacity={isHighlighted ? 1 : 0.85}
                        strokeWidth={isHighlighted ? 5 : 2.5}
                        strokeDasharray={isHighlighted ? undefined : "12 8"}
                      />
                    </g>
                  );
                })
              )}

              {/* Bounding boxes with double halo + color-blind-safe dash patterns */}
              {sceneGraph.regions.map((r) => {
                const isFocused = r.id === focusedRegionId;
                const color = ROLE_COLORS[r.role] || "#0284C7";
                const dash = isFocused
                  ? undefined
                  : r.role === "decision"
                  ? "10 6"
                  : r.role === "title" || r.role === "axis" || r.role === "legend"
                  ? "4 6"
                  : r.role === "edge"
                  ? "12 6 3 6"
                  : undefined;
                return (
                  <g key={r.id}>
                    {/* Dark outer halo guarantees high contrast over white chart backgrounds */}
                    <rect
                      x={r.box.x * 1000}
                      y={r.box.y * 1000}
                      width={r.box.w * 1000}
                      height={r.box.h * 1000}
                      rx={10}
                      fill={isFocused ? "rgba(253, 224, 71, 0.22)" : `${color}12`}
                      stroke="#020617"
                      strokeOpacity={isFocused ? 0.95 : 0.72}
                      strokeWidth={isFocused ? 10 : 5}
                      strokeDasharray={dash}
                    />
                    <rect
                      x={r.box.x * 1000}
                      y={r.box.y * 1000}
                      width={r.box.w * 1000}
                      height={r.box.h * 1000}
                      rx={10}
                      fill="none"
                      stroke={isFocused ? "#FDE047" : color}
                      strokeWidth={isFocused ? 5.5 : 2.5}
                      strokeDasharray={dash}
                    />
                  </g>
                );
              })}
            </svg>
          )}

          {/* Live Spatial Cursor Marker */}
          {activeCursor && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-[left,top] duration-75"
              style={{
                left: `${activeCursor.x * 100}%`,
                top: `${activeCursor.y * 100}%`,
              }}
            >
              <span className="cursor-pulse absolute -inset-3 rounded-full border-2 border-amber-400" />
              <span className="block h-5 w-5 rounded-full border-2 border-slate-950 bg-amber-400 shadow-[0_0_16px_rgba(251,191,36,0.9)]" />
            </div>
          )}

          {/* Loading overlay while Gemini Vision analyzes the image */}
          {isAnalyzing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-xl bg-slate-950/75 backdrop-blur-sm">
              <Loader2 className="h-9 w-9 animate-spin text-amber-400" aria-hidden="true" />
              <p className="text-base font-semibold text-white">
                Gemini AI is mapping regions &amp; musical data…
              </p>
              <p className="text-xs text-slate-200">
                You can still move your mouse to hear pixel contours right away.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Live Musical Telemetry Bar */}
      <div
        role="status"
        aria-label="Live audio position readout"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-600 bg-[#0D1424] px-4 py-2.5 text-sm"
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {sceneGraph ? (
            <Sparkles className="h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
          ) : (
            <Compass className="h-4 w-4 shrink-0 text-sky-300" aria-hidden="true" />
          )}
          <span className="truncate font-semibold text-white">
            {activeLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-4 font-mono text-xs text-slate-100">
          <span className="inline-flex items-center gap-1.5">
            <span className="text-slate-200">Note:</span>
            <strong className="rounded bg-purple-500/30 px-1.5 py-0.5 text-purple-100">
              {activeNote}
            </strong>
          </span>

          <span className="inline-flex items-center gap-1.5">
            <Headphones className="h-3.5 w-3.5 text-sky-300" aria-hidden="true" />
            <span className="text-slate-200">Pan:</span>
            <strong className="text-sky-100">{describePan(activePan)}</strong>
          </span>

          <div
            aria-hidden="true"
            className="relative h-2 w-24 overflow-hidden rounded-full bg-slate-700"
            title="Left to right stereo balance"
          >
            <div className="absolute top-0 bottom-0 left-1/2 w-px bg-slate-300" />
            <div
              className="absolute top-0 bottom-0 w-2.5 -translate-x-1/2 rounded-full bg-amber-300 transition-[left] duration-75"
              style={{ left: `${((activePan / 0.85 + 1) / 2) * 100}%` }}
            />
          </div>
        </div>
      </div>

      {/* Focused Region Detail Banner */}
      {focusedRegion && (
        <div
          role="region"
          aria-label="Currently focused region details"
          className="rounded-xl border-2 border-amber-300/70 bg-amber-500/15 px-4 py-3 text-sm text-white"
        >
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="rounded bg-amber-300/25 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-200">
              {focusedRegion.role.replace("_", " ")}
            </span>
            <strong className="text-base text-white">{focusedRegion.label}</strong>
            {focusedRegion.value && (
              <span className="font-mono font-bold text-amber-200">{focusedRegion.value}</span>
            )}
          </div>
          {focusedRegion.description && (
            <p className="mt-1 text-slate-100">{focusedRegion.description}</p>
          )}
        </div>
      )}
    </section>
  );
}
