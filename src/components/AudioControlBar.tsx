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
  Contrast,
  MessageCircle,
  Sun,
  Moon,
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
  fontScale: number;
  onChangeFontScale: (scale: number) => void;
  theme: "dark" | "light";
  onToggleTheme: () => void;
  highContrast: boolean;
  onToggleHighContrast: () => void;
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
  fontScale,
  onChangeFontScale,
  theme,
  onToggleTheme,
  highContrast,
  onToggleHighContrast,
}: AudioControlBarProps) {
  return (
    <section
      id="audio-controls"
      tabIndex={-1}
      aria-labelledby="audio-controls-heading"
      className="rounded-2xl border border-slate-600 bg-[#0D1424]/95 px-4 py-3 shadow-lg backdrop-blur focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
    >
      <h2 id="audio-controls-heading" className="sr-only">
        Audio, Display, and Navigation Controls
      </h2>

      <div className="flex flex-wrap items-center gap-2.5">
        {/* Primary Tour Button */}
        <button
          type="button"
          onClick={onToggleTour}
          disabled={!hasImage}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${
            isTourPlaying
              ? "bg-rose-700 text-white hover:bg-rose-600"
              : "bg-amber-400 text-slate-950 hover:bg-amber-300"
          }`}
          aria-pressed={isTourPlaying}
          aria-label={
            isTourPlaying
              ? "Stop guided musical audio tour (Space)"
              : "Play guided musical audio tour (Space)"
          }
        >
          {isTourPlaying ? (
            <>
              <Square className="h-4 w-4 fill-current" aria-hidden="true" />
              Stop Audio Tour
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
          aria-label="Test left, center, and right headphone stereo balance (T)"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-500 bg-slate-800 px-3 py-2 text-sm font-medium text-white transition hover:border-sky-300"
        >
          <Headphones className="h-4 w-4 text-sky-300" aria-hidden="true" />
          Stereo Test
          <kbd className="hidden rounded bg-slate-950 px-1.5 py-0.5 text-[11px] font-mono text-slate-200 sm:inline">
            T
          </kbd>
        </button>

        {/* Mode Toggle */}
        <button
          type="button"
          onClick={onToggleExploreMode}
          aria-pressed={exploreMode === "smart"}
          aria-label={
            exploreMode === "smart"
              ? "Current keyboard navigation mode: Smart Jump. Activate to switch to Free Cursor mode (M)"
              : "Current keyboard navigation mode: Free Cursor. Activate to switch to Smart Jump mode (M)"
          }
          className="inline-flex items-center gap-2 rounded-xl border border-slate-500 bg-slate-800 px-3 py-2 text-sm font-medium text-white transition hover:border-amber-300"
        >
          {exploreMode === "smart" ? (
            <>
              <Compass className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              Smart Jump Mode
            </>
          ) : (
            <>
              <MousePointer2 className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Free Cursor Mode
            </>
          )}
          <kbd className="hidden rounded bg-slate-950 px-1.5 py-0.5 text-[11px] font-mono text-slate-200 sm:inline">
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
          aria-label={`Musical pitch scale is ${settings.scale}. Activate to switch to ${
            settings.scale === "pentatonic" ? "smooth continuous pitch" : "pentatonic notes"
          }`}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-500 bg-slate-800 px-3 py-2 text-sm font-medium text-white transition hover:border-purple-300"
        >
          <Music2 className="h-4 w-4 text-purple-300" aria-hidden="true" />
          {settings.scale === "pentatonic" ? "Pentatonic Notes" : "Smooth Pitch"}
        </button>

        {/* Auto-Speak Chart Labels Toggle */}
        <button
          type="button"
          onClick={() =>
            onUpdateSettings({ autoSpeakLabels: !settings.autoSpeakLabels })
          }
          aria-pressed={settings.autoSpeakLabels}
          aria-label={`Automatic spoken chart labels are ${
            settings.autoSpeakLabels ? "on" : "off"
          }. Activate to toggle`}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
            settings.autoSpeakLabels
              ? "border-sky-400 bg-sky-500/20 text-sky-100"
              : "border-slate-600 bg-slate-900 text-slate-200 hover:border-slate-400"
          }`}
        >
          <Mic className="h-4 w-4" aria-hidden="true" />
          Speak Labels: {settings.autoSpeakLabels ? "On" : "Off"}
        </button>

        {/* Built-in Voice Navigation Guide Toggle (speaks Tab focus) */}
        <button
          type="button"
          onClick={() =>
            onUpdateSettings({ voiceGuide: !settings.voiceGuide })
          }
          aria-pressed={settings.voiceGuide}
          aria-label={`Built-in Voice Guide that reads focused buttons as you press Tab is ${
            settings.voiceGuide ? "on" : "off"
          }. Press G to toggle. Turn off if you already use NVDA, JAWS, or VoiceOver`}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
            settings.voiceGuide
              ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
              : "border-slate-600 bg-slate-900 text-slate-200 hover:border-slate-400"
          }`}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          Voice Guide: {settings.voiceGuide ? "On" : "Off"}
          <kbd className="hidden rounded bg-black/25 px-1.5 py-0.5 text-[11px] font-mono sm:inline">
            G
          </kbd>
        </button>

        {/* Visual Overlay Toggle */}
        <button
          type="button"
          onClick={() => onUpdateSettings({ showOverlay: !settings.showOverlay })}
          aria-pressed={settings.showOverlay}
          aria-label={`${
            settings.showOverlay ? "Hide" : "Show"
          } highlighted region boxes over the image (V)`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-500 bg-slate-800 px-3 py-2 text-sm font-medium text-white transition hover:border-slate-300"
        >
          {settings.showOverlay ? (
            <Eye className="h-4 w-4 text-amber-300" aria-hidden="true" />
          ) : (
            <EyeOff className="h-4 w-4 text-slate-200" aria-hidden="true" />
          )}
          Overlay: {settings.showOverlay ? "On" : "Off"}
        </button>

        {/* Light / Dark Theme Toggle */}
        <button
          type="button"
          onClick={onToggleTheme}
          aria-pressed={theme === "light"}
          aria-label={`Current color theme is ${theme}. Activate to switch to ${
            theme === "light" ? "Dark Mode" : "Light Mode"
          } (L)`}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-500 bg-slate-800 px-3 py-2 text-sm font-semibold text-white transition hover:border-sky-300"
        >
          {theme === "light" ? (
            <>
              <Sun className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Light Mode
            </>
          ) : (
            <>
              <Moon className="h-4 w-4 text-sky-300" aria-hidden="true" />
              Dark Mode
            </>
          )}
          <kbd className="hidden rounded bg-black/25 px-1.5 py-0.5 text-[11px] font-mono sm:inline">
            L
          </kbd>
        </button>

        {/* High Contrast Toggle */}
        <button
          type="button"
          onClick={onToggleHighContrast}
          aria-pressed={highContrast}
          aria-label={`High contrast display mode is ${
            highContrast ? "on" : "off"
          }. Activate to toggle`}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
            highContrast
              ? "border-amber-300 bg-amber-300 text-slate-950"
              : "border-slate-500 bg-slate-800 text-white hover:border-amber-300"
          }`}
        >
          <Contrast className="h-4 w-4" aria-hidden="true" />
          High Contrast
        </button>

        {/* Text Resize Controls */}
        <div
          role="group"
          aria-label="Text size controls"
          className="inline-flex items-center overflow-hidden rounded-xl border border-slate-500 bg-slate-900"
        >
          <button
            type="button"
            onClick={() => onChangeFontScale(Math.max(0.9, Number((fontScale - 0.15).toFixed(2))))}
            disabled={fontScale <= 0.9}
            aria-label="Decrease text size"
            className="px-2.5 py-1.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-40"
          >
            A-
          </button>
          <button
            type="button"
            onClick={() => onChangeFontScale(1)}
            aria-label={`Reset text size to default. Currently ${Math.round(fontScale * 100)} percent`}
            className="border-x border-slate-600 px-2.5 py-1.5 text-xs font-mono font-bold text-slate-100 hover:bg-slate-800"
          >
            {Math.round(fontScale * 100)}%
          </button>
          <button
            type="button"
            onClick={() => onChangeFontScale(Math.min(1.45, Number((fontScale + 0.15).toFixed(2))))}
            disabled={fontScale >= 1.45}
            aria-label="Increase text size"
            className="px-2.5 py-1.5 text-sm font-bold text-white hover:bg-slate-800 disabled:opacity-40"
          >
            A+
          </button>
        </div>

        {/* Sliders + Mute */}
        <div className="ml-auto flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <label htmlFor="music-volume-slider" className="whitespace-nowrap">
              Music Volume
            </label>
            <input
              id="music-volume-slider"
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) =>
                onUpdateSettings({ musicVolume: Number(e.target.value) })
              }
              aria-valuetext={`${Math.round(settings.musicVolume * 100)} percent`}
              className="w-20"
            />
            <span className="w-9 text-right font-mono text-xs text-slate-200">
              {Math.round(settings.musicVolume * 100)}%
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
            <label htmlFor="speech-rate-slider" className="whitespace-nowrap">
              Speech Speed
            </label>
            <input
              id="speech-rate-slider"
              type="range"
              min={0.7}
              max={1.8}
              step={0.05}
              value={settings.speechRate}
              onChange={(e) =>
                onUpdateSettings({ speechRate: Number(e.target.value) })
              }
              aria-valuetext={`${settings.speechRate.toFixed(1)} times normal speed`}
              className="w-20"
            />
            <span className="w-9 text-right font-mono text-xs text-slate-200">
              {settings.speechRate.toFixed(1)}x
            </span>
          </div>

          <button
            type="button"
            onClick={() => onUpdateSettings({ muted: !settings.muted })}
            aria-pressed={settings.muted}
            aria-label={
              settings.muted
                ? "Unmute music and spoken descriptions"
                : "Mute all music and spoken descriptions (Esc silences active audio)"
            }
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-sm font-bold transition ${
              settings.muted
                ? "border-rose-400 bg-rose-500/25 text-rose-100"
                : "border-slate-500 bg-slate-800 text-white hover:border-slate-300"
            }`}
          >
            {settings.muted ? (
              <>
                <VolumeX className="h-4 w-4" aria-hidden="true" />
                Sound Muted
              </>
            ) : (
              <>
                <Volume2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
                Sound On
              </>
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
