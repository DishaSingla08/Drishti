"use client";

import {
  Play,
  Square,
  Volume2,
  VolumeX,
  Headphones,
  Compass,
  MousePointer2,
  Eye,
  EyeOff,
  Music2,
  Mic,
} from "lucide-react";
import type { AudioSettings, ExploreMode } from "@/types/scene";

interface AudioControlBarProps {
  settings: AudioSettings;
  onUpdateSettings: (patch: Partial<AudioSettings>) => void;
  exploreMode: ExploreMode;
  onToggleExploreMode: () => void;
  isTourPlaying: boolean;
  onToggleTour: () => void;
  onStereoTest: () => void;
  hasImage: boolean;
}

export function AudioControlBar({
  settings,
  onUpdateSettings,
  exploreMode,
  onToggleExploreMode,
  isTourPlaying,
  onToggleTour,
  onStereoTest,
  hasImage,
}: AudioControlBarProps) {
  return (
    <section
      aria-label="Audio and navigation controls"
      className="rounded-2xl border border-slate-700/80 bg-[#0D1424]/95 px-4 py-3 shadow-lg backdrop-blur"
    >
      <div className="flex flex-wrap items-center gap-3">
        {/* Primary Tour Button */}
        <button
          type="button"
          onClick={onToggleTour}
          disabled={!hasImage}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-40 ${
            isTourPlaying
              ? "bg-rose-500 text-white hover:bg-rose-400"
              : "bg-amber-400 text-slate-950 hover:bg-amber-300"
          }`}
          aria-pressed={isTourPlaying}
          title="Play or stop guided musical tour (Space)"
        >
          {isTourPlaying ? (
            <>
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              Stop Tour
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              Play Audio Tour
            </>
          )}
          <kbd className="hidden rounded bg-black/20 px-1.5 py-0.5 text-[11px] font-mono sm:inline">
            Space
          </kbd>
        </button>

        {/* Stereo Calibration */}
        <button
          type="button"
          onClick={onStereoTest}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800/80 px-3 py-2 text-sm font-medium text-slate-100 transition hover:border-sky-400 hover:bg-slate-800"
          title="Test left, center, and right headphone panning (T)"
        >
          <Headphones className="h-4 w-4 text-sky-400" aria-hidden="true" />
          Stereo Test
          <kbd className="hidden rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-mono text-slate-300 sm:inline">
            T
          </kbd>
        </button>

        {/* Mode Toggle: Smart Jump vs Free Cursor */}
        <button
          type="button"
          onClick={onToggleExploreMode}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800/80 px-3 py-2 text-sm font-medium text-slate-100 transition hover:border-amber-400 hover:bg-slate-800"
          aria-pressed={exploreMode === "smart"}
          title="Toggle keyboard arrow mode between Smart Jump and Free Cursor (M)"
        >
          {exploreMode === "smart" ? (
            <>
              <Compass className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              Mode: Smart Jump
            </>
          ) : (
            <>
              <MousePointer2 className="h-4 w-4 text-amber-400" aria-hidden="true" />
              Mode: Free Cursor
            </>
          )}
          <kbd className="hidden rounded bg-slate-900 px-1.5 py-0.5 text-[11px] font-mono text-slate-300 sm:inline">
            M
          </kbd>
        </button>

        {/* Musical Scale Toggle */}
        <button
          type="button"
          onClick={() =>
            onUpdateSettings({
              scale: settings.scale === "pentatonic" ? "smooth" : "pentatonic",
            })
          }
          className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800/80 px-3 py-2 text-sm font-medium text-slate-100 transition hover:border-purple-400 hover:bg-slate-800"
          title="Switch between pleasant pentatonic notes and continuous smooth pitch"
        >
          <Music2 className="h-4 w-4 text-purple-400" aria-hidden="true" />
          {settings.scale === "pentatonic" ? "Pentatonic" : "Smooth Pitch"}
        </button>

        {/* Auto-Speak Toggle */}
        <button
          type="button"
          onClick={() =>
            onUpdateSettings({ autoSpeakLabels: !settings.autoSpeakLabels })
          }
          aria-pressed={settings.autoSpeakLabels}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-medium transition ${
            settings.autoSpeakLabels
              ? "border-sky-500/70 bg-sky-500/15 text-sky-200"
              : "border-slate-700 bg-slate-900/60 text-slate-400 hover:text-slate-200"
          }`}
          title="Automatically speak element labels as you point or jump"
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          Speak Labels: {settings.autoSpeakLabels ? "On" : "Off"}
        </button>

        {/* High-contrast visual overlay toggle */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ showOverlay: !settings.showOverlay })}
          aria-pressed={settings.showOverlay}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-600 bg-slate-800/80 px-3 py-2 text-sm font-medium text-slate-200 transition hover:border-slate-400"
          title="Show or hide highlighted region boxes over the image (V)"
        >
          {settings.showOverlay ? (
            <Eye className="h-4 w-4 text-amber-300" aria-hidden="true" />
          ) : (
            <EyeOff className="h-4 w-4 text-slate-400" aria-hidden="true" />
          )}
          Overlay
        </button>

        {/* Right cluster: Mute + Sliders */}
        <div className="ml-auto flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <span className="whitespace-nowrap">Music</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) =>
                onUpdateSettings({ musicVolume: Number(e.target.value) })
              }
              className="w-20"
              aria-label="Music volume"
            />
            <span className="w-8 text-right font-mono text-[11px] text-slate-400">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </label>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-300">
            <span className="whitespace-nowrap">Speed</span>
            <input
              type="range"
              min={0.7}
              max={1.8}
              step={0.05}
              value={settings.speechRate}
              onChange={(e) =>
                onUpdateSettings({ speechRate: Number(e.target.value) })
              }
              className="w-20"
              aria-label="Speech rate"
            />
            <span className="w-9 text-right font-mono text-[11px] text-slate-400">
              {settings.speechRate.toFixed(1)}x
            </span>
          </label>

          <button
            type="button"
            onClick={() => onUpdateSettings({ muted: !settings.muted })}
            aria-pressed={settings.muted}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
              settings.muted
                ? "border-rose-500/80 bg-rose-500/20 text-rose-200"
                : "border-slate-600 bg-slate-800/80 text-slate-100 hover:border-slate-400"
            }`}
            title="Mute or unmute all music and speech (Esc stops current audio)"
          >
            {settings.muted ? (
              <>
                <VolumeX className="h-4 w-4" aria-hidden="true" />
                Muted
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                Sound On
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
