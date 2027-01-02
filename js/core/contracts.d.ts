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
type ConceptBlock =
  | ['p' | 'note' | 'code', string]
  | ['ul', string[]]
  | ['table', string[], string[][]]
  | ['figure', string, number, string?];
interface Concept {
  title: string;
  explain: string;
  body?: ConceptBlock[];
  check: Challenge;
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
  linkTags?: Record<string, string>;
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
  wire?: string;
}
interface SceneModule {
  id: string;
  order: string;
  title: string;
  icon?: string;
  color?: string;
  tagline?: string;
  desc?: string;
  status?: string;
  badge?: string;
  level?: string;
  advice?: string;
  chapters: string[];
}
interface CliArg {
  name: string;
  type: 'choice' | 'text';
  candidates?: string[];
  pattern?: string;
  hint?: string;
  optional?: boolean;
  rest?: boolean;
}
interface CliCommand {
  id: string;
  view: string;
  words: string[];
  args?: CliArg[];
  to?: string | ((cfg: any, args: Record<string, string>, session: any) => string | void);
  run?: (cfg: any, args: Record<string, string>, ctx: any) => string[] | string | void;
}
interface CliTask {
  id: string;
  title: string;
  brief: string;
  device: string;
  views: Record<string, string>;
  start?: string;
  main?: string;
  initial?: Record<string, any>;
  commands: CliCommand[];
  checks: { id: string; label: string; test: (cfg: any, ctx: any) => boolean }[];
  solution: string[];
  wrong: string[];
  effect?: Record<string, string>;
}
interface Scene {
  meta: {
    id: string;
    module?: string;
    title: string;
    chapter: string;
    reference: string;
    icon?: string;
    goals: string[];
    legend?: string;
    mixNote?: string;
    level?: string;
  };
  mode: 'topology' | 'structure' | 'sequence';
  proto?: string;
  steps: SceneStep[];
  concepts: Concept[];
  quiz: Challenge[];
  params?: SceneParam[];
  presets?: { label: string; values: Record<string, string> }[];
  lifelines?: string[];
  topology?: {
    nodes: { id: string; type: string; label: string; x: number; y: number; info: Record<string, string> }[];
    links: { id: string; a: string; b: string; off?: boolean; label?: string; offset?: number; state?: 'blocked' }[];
  };
  layout?: Record<string, any>;
  cli?: CliTask[];
  expected?: string;
  key: string;
}
interface FrameSequence {
  ms: number;
  draw: (fraction: number) => void;
  end?: number;
  hide?: () => void;
}
type SceneRenderer = (root: HTMLElement, sc: Scene, step: number) => FrameSequence | null;
interface Lesson extends Omit<Scene, 'expected' | 'key'> {
  build?: (params: Record<string, string>) => Partial<Scene>;
  expected?: Record<string, string>;
}
interface NetVizApp {
  [module: string]: any;
  modules: Record<string, SceneModule>;
  module: string | null;
  current: Scene;
  scenarios: Record<string, Lesson>;
  params: Record<string, string>;
  renderers: Record<Scene['mode'], SceneRenderer>;
  on(event: string, fn: (...args: any[]) => void): void;
  emit(event: string, ...args: any[]): void;
  esc(value: unknown): string;
  icon(name: string, size?: number): string;
  loadScenario(id: string): Lesson;
  moduleOf(sc: Lesson | Scene): string;
  firstCourse(moduleId?: string): string;
  build(base: Lesson, values: Record<string, string>): Scene;
  load?: (id: string, custom?: Record<string, string> | null, at?: number | null) => void;
  home?: (focusId?: string | null) => void;
  enterModule?: (id: string) => void;
  renderHome?: () => void;
}
