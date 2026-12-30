export type StageName = "Lines" | "Clay" | "Color" | "Final";

export type ShotId =
  | "wall"
  | "stone"
  | "towers"
  | "terrain"
  | "forest"
  | "grass"
  | "bike"
  | "rider"
  | "fall"
  | "light"
  | "sound"
  | "speed";

export type LookTool = "" | "split" | "lens" | "grid" | "dots";

export type ScreenTab = 0 | 1 | 2 | 3;

export interface ShotFileLine {
  name: string;
  lines: number;
}

export interface ShotItem {
  id: ShotId;
  group: number;
  title: string;
  summary: string;
  fact: string;
  tease: string;
  files: ShotFileLine[];
  notes: [string, string, string, string];
  spots: [[number, number], [number, number], [number, number], [number, number]];
  img: string;
  cardImg: string;
  thumb: string;
  film?: "ride" | "away";
  side?: number;
  scale?: number;
  fill?: number;
}

export interface PromptDetail {
  text: string;
  check: string;
}

export interface DownloadFileItem {
  key: "code" | "skill";
  title: string;
  description: string;
  mb: number;
  url: string;
  filename: string;
}

export interface GuideStepItem {
  title: string;
  shortTitle: string;
  text: string;
  cmd?: string;
}

export type ToolCategoryKey =
  | "Build"
  | "Draw"
  | "Physics"
  | "Models"
  | "Sound"
  | "Test"
  | "Publish";

export interface ToolItem {
  title: string;
  repo: string;
  summary: string;
  stars: number;
  category: ToolCategoryKey;
  usedHere?: boolean;
}

export interface RideTowerMarker {
  s: number;
  name?: string;
}

export type RideSample = [speed: number, lean: number, jump: number, distance: number];

export interface RideData {
  step: number;
  len: number;
  x: number[];
  y: number[];
  z: number[];
  towers: RideTowerMarker[];
  log: Record<string, RideSample[]>;
}

export interface ViewerShotConfig {
  img: string;
  film?: string | null;
  side?: number;
  scale?: number;
  fill?: number;
  dx?: number;
  sway?: number;
}

export interface ProbeBuffer {
  f: WebGLFramebuffer;
  W: number;
  H: number;
  b: Uint8Array;
}

export interface ViewerInstance {
  w: number;
  cmp: number;
  lens: [number, number, number] | null;
  pts: number;
  px: ProbeBuffer | null;
  shot: ViewerShotConfig | null;
  ok: boolean;
  time: number;
  t: number;
  len: number;
  playing: number;
  box: [number, number, number, number];
  step?: (dt: number, paused: boolean) => void;
  redraw?: () => void;
  load: (shot: ViewerShotConfig) => Promise<number>;
  thumbs: (list: HTMLCanvasElement[]) => void;
  video: () => HTMLVideoElement | null;
  kill: () => void;
}
