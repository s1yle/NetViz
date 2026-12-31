interface FieldTable {
  layer: string;
  fields: { name: string; value: string; note?: string; changed?: boolean }[];
}
interface Challenge {
  id?: string;
  group?: string;
  type: 'single' | 'multi' | 'order' | 'blank';
  stem: string;
  options?: string[];
  answer: number | number[] | string[];
  explain: string;
}
interface Flight {
  inspector?: FieldTable;
  link: string;
  label: string;
  proto: string;
  delay?: number;
  duration?: number;
  reverse?: boolean;
}
interface SceneStep {
  title: string;
  short: string;
  explain: string;
  state: Record<string, Record<string, string | number | string[][]>>;
  inspector?: FieldTable;
  packets?: Flight[];
  predict?: Challenge;
  highlight?: string[];
  dwell?: number;
  note?: string;
  hint?: [string, string];
  bubble?: [string, string];
  window?: { base: number; end: number; width: number };
  message?: { label: string; back?: boolean; both?: boolean; lost?: boolean };
  layer?: number;
}
interface SceneParam {
  id: string;
  label: string;
  type: 'text' | 'select' | 'slider' | 'link' | 'attach';
  options: { id: string; label: string }[];
  default: string;
}
interface Scene {
  meta: { id: string; title: string; chapter: string; reference: string; icon?: string; goals: string[] };
  mode: 'topology' | 'structure' | 'sequence';
  proto?: string;
  steps: SceneStep[];
  concepts: { title: string; explain: string; check: Challenge }[];
  quiz: Challenge[];
  params?: SceneParam[];
  presets?: { label: string; values: Record<string, string> }[];
  lifelines?: string[];
  topology?: {
    nodes: { id: string; type: string; label: string; x: number; y: number; info: Record<string, string> }[];
    links: { id: string; a: string; b: string; off?: boolean }[];
  };
  layout?: Record<string, any>;
  expected?: string;
  key: string;
}
interface FrameSequence {
  ms: number;
  draw: (fraction: number) => void;
  end?: number;
}
type SceneRenderer = (root: HTMLElement, sc: Scene, step: number) => FrameSequence | null;
interface Lesson extends Omit<Scene, 'expected' | 'key'> {
  build?: (params: Record<string, string>) => Partial<Scene>;
  expected?: Record<string, string>;
}
interface NetVizApp {
  [module: string]: any;
  current: Scene;
  scenarios: Record<string, Lesson>;
  params: Record<string, string>;
  renderers: Record<Scene['mode'], SceneRenderer>;
  on(event: string, fn: (...args: any[]) => void): void;
  emit(event: string, ...args: any[]): void;
  esc(value: unknown): string;
  icon(name: string, size?: number): string;
  loadScenario(id: string): Lesson;
  build(base: Lesson, values: Record<string, string>): Scene;
}
