export type ChartType =
  | "line_chart"
  | "bar_chart"
  | "pie_chart"
  | "scatter_plot"
  | "flowchart"
  | "architecture_diagram"
  | "org_chart"
  | "other";

export type RegionRole =
  | "bar"
  | "data_point"
  | "line"
  | "slice"
  | "node"
  | "decision"
  | "start_end"
  | "edge"
  | "title"
  | "axis"
  | "legend"
  | "other";

export interface NormalizedBox {
  /** Left edge in [0, 1] */
  x: number;
  /** Top edge in [0, 1] */
  y: number;
  /** Width in [0, 1] */
  w: number;
  /** Height in [0, 1] */
  h: number;
}

export interface SceneRegion {
  id: string;
  label: string;
  role: RegionRole;
  description: string;
  value?: string;
  /** Optional relative magnitude in [0, 1] for musical pitch mapping */
  valueNormalized?: number;
  box: NormalizedBox;
  connectionsTo: string[];
}

export interface DataPoint {
  label: string;
  xNorm: number;
  yNorm: number;
  valueText: string;
}

export interface DataSeries {
  name: string;
  description: string;
  points: DataPoint[];
}

export interface SceneAxes {
  xLabel?: string;
  yLabel?: string;
  xUnit?: string;
  yUnit?: string;
  yMin?: string;
  yMax?: string;
}

export interface SceneGraph {
  type: ChartType;
  title: string;
  summary: string;
  keyTakeaways: string[];
  axes?: SceneAxes;
  regions: SceneRegion[];
  series: DataSeries[];
  tourOrder: string[];
  suggestedQuestions: string[];
  modelUsed?: string;
  analyzedAt?: string;
}

export interface QATurn {
  id: string;
  role: "user" | "assistant";
  text: string;
  focusRegionId?: string | null;
  timestamp: string;
}

export type ExploreMode = "smart" | "free";
export type MusicalScale = "pentatonic" | "smooth";

export interface AudioSettings {
  muted: boolean;
  musicVolume: number; // 0..1
  speechVolume: number; // 0..1
  speechRate: number; // 0.6..2.0
  autoSpeakLabels: boolean;
  voiceGuide: boolean; // built-in spoken focus readout when Tabbing through UI
  scale: MusicalScale;
  pixelSonification: boolean;
  showOverlay: boolean;
}

export interface CursorTelemetry {
  x: number;
  y: number;
  pitchHz: number;
  noteName: string;
  pan: number;
  activeLabel: string;
  activeRole: RegionRole | "pixel" | "empty";
  inkIntensity: number;
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  muted: false,
  musicVolume: 0.7,
  speechVolume: 0.9,
  speechRate: 0.92,
  autoSpeakLabels: true,
  voiceGuide: true,
  scale: "pentatonic",
  pixelSonification: true,
  showOverlay: true,
};
