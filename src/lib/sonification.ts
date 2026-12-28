import type {
  AudioSettings,
  MusicalScale,
  RegionRole,
  SceneGraph,
  SceneRegion,
} from "@/types/scene";

// C major pentatonic across 3 octaves (C3 -> C6) — pleasant, consonant, intuitive pitch steps
const PENTATONIC_MIDI = [
  48, 50, 52, 55, 57, // C3 D3 E3 G3 A3
  60, 62, 64, 67, 69, // C4 D4 E4 G4 A4
  72, 74, 76, 79, 81, // C5 D5 E5 G5 A5
  84, // C6
];

const NOTE_NAMES = [
  "C",
  "C#",
  "D",
  "D#",
  "E",
  "F",
  "F#",
  "G",
  "G#",
  "A",
  "A#",
  "B",
];

function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function hzToNoteName(hz: number): string {
  const midi = Math.round(69 + 12 * Math.log2(Math.max(hz, 20) / 440));
  const note = NOTE_NAMES[((midi % 12) + 12) % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${note}${octave}`;
}

export function mapNormToPitch(
  yNorm: number,
  scale: MusicalScale
): { hz: number; noteName: string } {
  const clamped = Math.max(0, Math.min(1, yNorm));
  if (scale === "pentatonic") {
    const idx = Math.round(clamped * (PENTATONIC_MIDI.length - 1));
    const midi = PENTATONIC_MIDI[idx];
    const hz = midiToHz(midi);
    return { hz, noteName: hzToNoteName(hz) };
  }
  // Smooth continuous pitch across C3 (130.8 Hz) to C6 (1046.5 Hz)
  const midi = 48 + clamped * 36;
  const hz = midiToHz(midi);
  return { hz, noteName: hzToNoteName(hz) };
}

export function mapXToPan(xNorm: number): number {
  const clamped = Math.max(0, Math.min(1, xNorm));
  // Keep slightly inside full hard pan for comfortable headphone listening
  return (clamped * 2 - 1) * 0.85;
}

export interface TourCallbacks {
  onStep: (payload: {
    x: number;
    y: number;
    pitchHz: number;
    noteName: string;
    pan: number;
    label: string;
    speakText: string;
    regionId?: string;
    stepIndex: number;
    totalSteps: number;
  }) => void;
  onComplete: () => void;
}

/**
 * Pure Web Audio API musical spatial sonification engine.
 * Translates 2D chart/diagram coordinates and semantic roles into stereo music.
 */
export class SonificationEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // Continuous hover voice (for smooth mouse exploration)
  private hoverOsc: OscillatorNode | null = null;
  private hoverSubOsc: OscillatorNode | null = null;
  private hoverFilter: BiquadFilterNode | null = null;
  private hoverGain: GainNode | null = null;
  private hoverPanner: StereoPannerNode | null = null;

  private lastEdgeTickTime = 0;
  private tourTimer: ReturnType<typeof setTimeout> | null = null;
  private isTourActive = false;

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.15;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.7;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public applySettings(settings: AudioSettings): void {
    if (this.masterGain && this.ctx) {
      const target = settings.muted ? 0 : Math.max(0, Math.min(1, settings.musicVolume));
      this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.03);
    }
  }

  /**
   * Plays a crisp musical note shaped to match the element's semantic role.
   */
  public playRoleTone(
    role: RegionRole | "pixel",
    xNorm: number,
    yNorm: number,
    settings: AudioSettings,
    durationSec = 0.28
  ): { hz: number; noteName: string; pan: number } {
    const { hz, noteName } = mapNormToPitch(yNorm, settings.scale);
    const pan = mapXToPan(xNorm);
    if (settings.muted || settings.musicVolume <= 0.01) {
      return { hz, noteName, pan };
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return { hz, noteName, pan };

    const now = ctx.currentTime;
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(pan, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    panner.connect(this.compressor);
    env.connect(panner);

    if (role === "bar" || role === "data_point") {
      // Warm marimba-like mallet pluck
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, now);

      const overtone = ctx.createOscillator();
      overtone.type = "sine";
      overtone.frequency.setValueAtTime(hz * 2, now);
      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.22, now);
      overGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec * 0.45);

      env.gain.linearRampToValueAtTime(0.26, now + 0.012);
      env.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      osc.connect(env);
      overtone.connect(overGain);
      overGain.connect(env);
      osc.start(now);
      overtone.start(now);
      osc.stop(now + durationSec + 0.05);
      overtone.stop(now + durationSec + 0.05);
    } else if (role === "node" || role === "start_end" || role === "decision") {
      // Soft Rhodes/bell chordal tone to distinguish diagram blocks from chart bars
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(hz, now);

      const harmonic = ctx.createOscillator();
      harmonic.type = role === "decision" ? "triangle" : "sine";
      harmonic.frequency.setValueAtTime(
        role === "decision" ? hz * 1.5 : hz * 2,
        now
      );
      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(role === "decision" ? 0.18 : 0.12, now);
      hGain.gain.exponentialRampToValueAtTime(0.001, now + durationSec * 1.1);

      const totalDur = durationSec * 1.35;
      env.gain.linearRampToValueAtTime(0.24, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, now + totalDur);

      osc.connect(env);
      harmonic.connect(hGain);
      hGain.connect(env);
      osc.start(now);
      harmonic.start(now);
      osc.stop(now + totalDur + 0.05);
      harmonic.stop(now + totalDur + 0.05);
    } else if (role === "slice") {
      // Lush soft triad swell for pie slices
      const ratios = [1, 1.25, 1.5];
      const totalDur = durationSec * 1.4;
      env.gain.linearRampToValueAtTime(0.18, now + 0.06);
      env.gain.exponentialRampToValueAtTime(0.001, now + totalDur);
      for (const ratio of ratios) {
        const o = ctx.createOscillator();
        o.type = "sine";
        o.frequency.setValueAtTime(hz * ratio, now);
        o.connect(env);
        o.start(now);
        o.stop(now + totalDur + 0.05);
      }
    } else if (role === "edge") {
      // Gentle rising fifth shimmer indicating directional connection
      const osc = ctx.createOscillator();
      osc.type = "sine";
      osc.frequency.setValueAtTime(hz, now);
      osc.frequency.exponentialRampToValueAtTime(hz * 1.498, now + durationSec);
      env.gain.linearRampToValueAtTime(0.16, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      osc.connect(env);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    } else if (role === "title" || role === "axis" || role === "legend") {
      // Quiet woody tap for structural labels
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(Math.max(150, hz * 0.55), now);
      env.gain.linearRampToValueAtTime(0.12, now + 0.008);
      env.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(env);
      osc.start(now);
      osc.stop(now + 0.13);
    } else {
      // Smooth warm sine/triangle tone for trends & general regions
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(hz, now);
      env.gain.linearRampToValueAtTime(0.2, now + 0.02);
      env.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
      osc.connect(env);
      osc.start(now);
      osc.stop(now + durationSec + 0.05);
    }

    return { hz, noteName, pan };
  }

  /**
   * Subtle crisp tick when crossing the image border or entering a region boundary.
   */
  public playBoundaryTick(xNorm: number, settings: AudioSettings, strong = false): void {
    if (settings.muted || settings.musicVolume <= 0.01) return;
    const nowMs = performance.now();
    if (nowMs - this.lastEdgeTickTime < 85) return;
    this.lastEdgeTickTime = nowMs;

    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(mapXToPan(xNorm), now);
    const osc = ctx.createOscillator();
    osc.type = "square";
    osc.frequency.setValueAtTime(strong ? 260 : 620, now);
    osc.frequency.exponentialRampToValueAtTime(strong ? 110 : 280, now + 0.035);

    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = strong ? 900 : 1800;

    const env = ctx.createGain();
    env.gain.setValueAtTime(strong ? 0.14 : 0.06, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(filter);
    filter.connect(env);
    env.connect(panner);
    panner.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  /**
   * Updates a smooth continuous musical tone while dragging/sweeping the pointer.
   * Uses real ink/contrast intensity from the image so blank space is quiet and lines/bars sing!
   */
  public updateHoverTone(
    xNorm: number,
    yNorm: number,
    intensity: number, // 0 (blank) .. 1 (strong ink/element)
    settings: AudioSettings
  ): { hz: number; noteName: string; pan: number } {
    const { hz, noteName } = mapNormToPitch(yNorm, settings.scale);
    const pan = mapXToPan(xNorm);

    if (settings.muted || settings.musicVolume <= 0.01) {
      this.stopHoverTone();
      return { hz, noteName, pan };
    }

    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return { hz, noteName, pan };

    if (!this.hoverOsc || !this.hoverGain || !this.hoverPanner || !this.hoverFilter || !this.hoverSubOsc) {
      this.hoverOsc = ctx.createOscillator();
      this.hoverSubOsc = ctx.createOscillator();
      this.hoverFilter = ctx.createBiquadFilter();
      this.hoverGain = ctx.createGain();
      this.hoverPanner = ctx.createStereoPanner();

      this.hoverOsc.type = "triangle";
      this.hoverSubOsc.type = "sine";
      this.hoverFilter.type = "lowpass";
      this.hoverFilter.frequency.value = 1100;
      this.hoverGain.gain.value = 0.0001;

      const subGain = ctx.createGain();
      subGain.gain.value = 0.35;

      this.hoverOsc.connect(this.hoverFilter);
      this.hoverSubOsc.connect(subGain);
      subGain.connect(this.hoverFilter);
      this.hoverFilter.connect(this.hoverGain);
      this.hoverGain.connect(this.hoverPanner);
      this.hoverPanner.connect(this.compressor);

      this.hoverOsc.start();
      this.hoverSubOsc.start();
    }

    const now = ctx.currentTime;
    const clampedIntensity = Math.max(0, Math.min(1, intensity));
    // Soft ambient floor only when hovering active content, near-silence on pure white background
    const gainTarget = clampedIntensity > 0.08 ? 0.02 + clampedIntensity * 0.14 : 0.0001;

    this.hoverOsc.frequency.setTargetAtTime(hz, now, 0.03);
    this.hoverSubOsc.frequency.setTargetAtTime(hz * 0.5, now, 0.03);
    this.hoverFilter.frequency.setTargetAtTime(550 + clampedIntensity * 2200, now, 0.04);
    this.hoverPanner.pan.setTargetAtTime(pan, now, 0.025);
    this.hoverGain.gain.setTargetAtTime(gainTarget, now, 0.04);

    return { hz, noteName, pan };
  }

  public stopHoverTone(): void {
    if (this.hoverGain && this.ctx) {
      this.hoverGain.gain.setTargetAtTime(0.0001, this.ctx.currentTime, 0.05);
    }
  }

  /**
   * Soft spatial UI tick played when Tab focus moves to another control.
   * Gently pans left-to-right based on the element's horizontal screen position.
   */
  public playFocusTick(xNorm: number, settings: AudioSettings): void {
    if (settings.muted || settings.musicVolume <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.compressor) return;
    const now = ctx.currentTime;

    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(mapXToPan(xNorm) * 0.65, now);

    const osc = ctx.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(520 + (1 - Math.abs(xNorm - 0.5) * 2) * 80, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.045);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.065, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(env);
    env.connect(panner);
    panner.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  /**
   * Plays a brief rising double-chime when the user jumps onto a connected arrow target.
   */
  public playConnectionChime(xNorm: number, settings: AudioSettings): void {
    if (settings.muted || settings.musicVolume <= 0.01) return;
    this.playRoleTone("edge", xNorm, 0.55, settings, 0.18);
  }

  /**
   * Plays a Left -> Center -> Right headphone calibration arpeggio.
   */
  public playStereoTest(
    settings: AudioSettings,
    onCue?: (label: string, pan: number) => void
  ): void {
    this.stopTour();
    const steps: Array<{ label: string; x: number; y: number; delay: number }> = [
      { label: "Left ear", x: 0.05, y: 0.25, delay: 0 },
      { label: "Center", x: 0.5, y: 0.5, delay: 520 },
      { label: "Right ear", x: 0.95, y: 0.78, delay: 1040 },
    ];

    for (const s of steps) {
      setTimeout(() => {
        this.playRoleTone("node", s.x, s.y, settings, 0.36);
        onCue?.(s.label, mapXToPan(s.x));
      }, s.delay);
    }
  }

  /**
   * Plays a guided musical Audio Tour of a dynamically analyzed SceneGraph.
   * For quantitative charts with series points, sweeps left-to-right playing the curve as a melody.
   * For diagrams/flowcharts, walks through tourOrder playing distinct node/decision chimes.
   */
  public startTour(
    scene: SceneGraph,
    settings: AudioSettings,
    callbacks: TourCallbacks
  ): void {
    this.stopTour();
    this.stopHoverTone();
    this.isTourActive = true;

    const isDiagram =
      scene.type === "flowchart" ||
      scene.type === "architecture_diagram" ||
      scene.type === "org_chart";

    const primarySeries = scene.series?.[0];
    if (!isDiagram && primarySeries && primarySeries.points.length > 0) {
      const pts = primarySeries.points;
      const stepMs = pts.length > 10 ? 480 : 680;
      let idx = 0;

      const runPoint = () => {
        if (!this.isTourActive) return;
        if (idx >= pts.length) {
          this.isTourActive = false;
          callbacks.onComplete();
          return;
        }
        const pt = pts[idx];
        const yImage = 1 - pt.yNorm;
        const { hz, noteName, pan } = this.playRoleTone(
          scene.type === "bar_chart" ? "bar" : "data_point",
          pt.xNorm,
          pt.yNorm,
          settings,
          Math.min(0.45, stepMs / 1000)
        );
        // Attempt to match nearest region so it highlights on canvas
        const matched = this.findNearestRegion(scene.regions, pt.xNorm, yImage);
        callbacks.onStep({
          x: pt.xNorm,
          y: yImage,
          pitchHz: hz,
          noteName,
          pan,
          label: pt.label,
          speakText: `${pt.label}: ${pt.valueText}`,
          regionId: matched?.id,
          stepIndex: idx,
          totalSteps: pts.length,
        });
        idx += 1;
        this.tourTimer = setTimeout(runPoint, stepMs);
      };

      runPoint();
      return;
    }

    // Walkthrough by tourOrder regions (great for diagrams, flowcharts, pie charts)
    const regionMap = new Map(scene.regions.map((r) => [r.id, r]));
    const ordered: SceneRegion[] = scene.tourOrder
      .map((id) => regionMap.get(id))
      .filter((r): r is SceneRegion => Boolean(r));
    const list = ordered.length > 0 ? ordered : scene.regions;

    if (list.length === 0) {
      this.isTourActive = false;
      callbacks.onComplete();
      return;
    }

    let idx = 0;
    const stepMs = 1750;
    const runRegion = () => {
      if (!this.isTourActive) return;
      if (idx >= list.length) {
        this.isTourActive = false;
        callbacks.onComplete();
        return;
      }
      const r = list[idx];
      const cx = r.box.x + r.box.w / 2;
      const cy = r.box.y + r.box.h / 2;
      const yPitch = r.valueNormalized ?? 1 - cy;

      const { hz, noteName, pan } = this.playRoleTone(
        r.role,
        cx,
        yPitch,
        settings,
        0.48
      );

      const valPart = r.value ? `, ${r.value}` : "";
      callbacks.onStep({
        x: cx,
        y: cy,
        pitchHz: hz,
        noteName,
        pan,
        label: r.label,
        speakText: `${r.label}${valPart}`,
        regionId: r.id,
        stepIndex: idx,
        totalSteps: list.length,
      });

      idx += 1;
      this.tourTimer = setTimeout(runRegion, stepMs);
    };

    runRegion();
  }

  /**
   * Sweeps across raw image pixel data left-to-right when no Gemini sceneGraph is loaded yet.
   * 100% dynamic — reads the actual visual ink positions on the uploaded image!
   */
  public startRawPixelSweep(
    sampleColumnY: (xNorm: number) => { yNorm: number; intensity: number },
    settings: AudioSettings,
    onStep: (x: number, y: number, pitchHz: number, noteName: string, pan: number, intensity: number) => void,
    onComplete: () => void
  ): void {
    this.stopTour();
    this.isTourActive = true;
    const totalSteps = 28;
    const stepMs = 150;
    let idx = 0;

    const tick = () => {
      if (!this.isTourActive) return;
      if (idx >= totalSteps) {
        this.stopHoverTone();
        this.isTourActive = false;
        onComplete();
        return;
      }
      const x = idx / (totalSteps - 1);
      const { yNorm, intensity } = sampleColumnY(x);
      const yPitch = 1 - yNorm;
      const { hz, noteName, pan } = this.updateHoverTone(
        x,
        yPitch,
        Math.max(0.2, intensity),
        settings
      );
      onStep(x, yNorm, hz, noteName, pan, intensity);
      idx += 1;
      this.tourTimer = setTimeout(tick, stepMs);
    };

    tick();
  }

  public stopTour(): void {
    this.isTourActive = false;
    if (this.tourTimer) {
      clearTimeout(this.tourTimer);
      this.tourTimer = null;
    }
    this.stopHoverTone();
  }

  public get tourRunning(): boolean {
    return this.isTourActive;
  }

  public dispose(): void {
    this.stopTour();
    try {
      this.hoverOsc?.stop();
      this.hoverSubOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore cleanup errors
    }
    this.ctx = null;
  }

  private findNearestRegion(
    regions: SceneRegion[],
    xNorm: number,
    yNorm: number
  ): SceneRegion | undefined {
    let best: SceneRegion | undefined;
    let bestDist = Infinity;
    for (const r of regions) {
      if (r.role === "title" || r.role === "axis" || r.role === "legend") continue;
      const cx = r.box.x + r.box.w / 2;
      const cy = r.box.y + r.box.h / 2;
      const d = Math.hypot(cx - xNorm, cy - yNorm);
      if (d < bestDist && d < 0.25) {
        bestDist = d;
        best = r;
      }
    }
    return best;
  }
}

export const sonification = new SonificationEngine();
