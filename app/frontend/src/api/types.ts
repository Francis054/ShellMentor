/* Shapes of the ShellMentor API, transcribed from app/API.md (contract v1). */

export type Role = 'learner' | 'instructor';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type ModuleSlug = 'pentest' | 'soc' | 'intel' | 'grc' | 'forensics' | 'devsecops';

export type ApiProvider = 'openai' | 'anthropic' | 'gemini' | 'groq' | 'openrouter' | 'mistral' | 'custom';

export interface User {
  id: number;
  email: string;
  full_name: string;
  role: Role;
  level: Level;
  is_instructor: boolean;
  date_joined: string;
  /** Learners connect their own model and set their level before using the app. */
  needs_setup: boolean;
  /** The learner's own Ollama / LM Studio, used by their browser. */
  ai: { provider: 'ollama' | 'lmstudio'; base_url: string; model: string } | null;
  /** What answers this learner: their own model, their API key, the server's model, or the built-in Guide (no model). */
  assistant: 'own' | 'api' | 'server' | 'guide';
  /** The learner's own AI service account. The key itself is never sent back, only its last 4 characters. */
  api: { provider: ApiProvider; label: string; base_url: string; model: string; key_hint: string; added_at: string } | null;
  placement_score: number | null;
  placement_max: number | null;
  mentor_plan_md: string;
  mentor_plan_at: string | null;
}

export interface PlacementQuestion {
  key: string;
  module: ModuleSlug;
  prompt: string;
  points: number;
}

export interface PlacementResult {
  grades: { points: number; feedback: string }[];
  score: number;
  max: number;
  suggested_level: Level;
}

export interface RecommendedLesson {
  slug: string;
  title: string;
  track: string;
  module: ModuleSlug;
  minutes: number;
}

export interface PromptMessages {
  messages: { role: 'system' | 'user' | 'assistant'; content: string }[];
}

export interface SignupBody {
  email: string;
  full_name: string;
  password: string;
  level: Level;
  accepted_terms: true;
}

/* ---------- LLM ---------- */
export interface LlmModel {
  name: string;
  size_bytes: number;
  parameter_size: string;
  family: string;
  modified_at: string;
  /** 'ollama' or 'openai' (LM Studio / OpenAI-compatible). */
  source?: string;
}

export type LlmTask = 'tutor' | 'grading' | 'copilot' | 'digest';
export const LLM_TASKS: LlmTask[] = ['tutor', 'grading', 'copilot', 'digest'];

export interface LlmSettings {
  default_model: string;
  task_models: Record<LlmTask, string>;
  openai_base_url: string;
  /** Empty = the bundled Ollama container. */
  ollama_url: string;
  /** The OpenAI-compatible server's key is never sent back: only whether one is saved, and its last 4. */
  has_openai_key?: boolean;
  openai_key_hint?: string;
}

/** What the settings form may send: the key is write-only. */
export type LlmSettingsUpdate = LlmSettings & { openai_api_key?: string; clear_openai_api_key?: boolean };

export interface OllamaSource {
  key: string;
  label: string;
  url: string;
  /** FreeLLMAPI: its dashboard on this computer, and that it needs its unified key. */
  dashboard?: string;
  needs_key?: boolean;
}

export interface LlmStatus {
  reachable: boolean;
  error?: string;
  models: LlmModel[];
  settings: LlmSettings;
  ollama_effective?: string;
  ollama_sources?: OllamaSource[];
  openai_sources?: OllamaSource[];
}

export interface LlmTestResult {
  ok: boolean;
  latency_ms: number;
  reply: string;
}

export interface PullEvent {
  status?: string;
  completed?: number;
  total?: number;
  done?: boolean;
  error?: string;
}

/* ---------- Tutor ---------- */
export type TutorMode = 'hint' | 'explain';

export interface TutorSession {
  id: number;
  module: ModuleSlug;
  title: string;
  lesson: string | null;
  created_at: string;
}

export interface TutorMessage {
  id: number | string;
  role: 'user' | 'assistant';
  content: string;
  /** Which model wrote an assistant message. */
  model?: string;
  created_at: string;
}

export interface TutorSessionDetail extends TutorSession {
  messages: TutorMessage[];
}

/* ---------- Learning ---------- */
export interface Track {
  slug: string;
  module: ModuleSlug;
  title: string;
  summary: string;
  lesson_count: number;
  completed_count: number;
}

export interface TrackLesson {
  slug: string;
  title: string;
  order: number;
  minutes: number;
  completed: boolean;
}

export interface TrackDetail extends Track {
  lessons: TrackLesson[];
}

export interface QuizQuestion {
  id: number | string;
  kind: 'mcq' | 'short';
  prompt: string;
  choices?: string[];
}

export interface Lesson {
  slug: string;
  track: string;
  module: ModuleSlug;
  title: string;
  minutes: number;
  objectives: string[];
  body_md: string;
  try_it: { label: string; route: string } | null;
  quiz: QuizQuestion[];
  completed: boolean;
  best_score: number | null;
}

export type QuizAnswers = Record<string, number | string>;

export interface QuizQuestionResult {
  question: number | string;
  correct: boolean;
  score: number;
  max: number;
  feedback: string;
  explanation: string;
}

export interface QuizResult {
  score: number;
  max_score: number;
  passed: boolean;
  results: QuizQuestionResult[];
}

export interface Progress {
  lessons_completed: number;
  lessons_total: number;
  quiz_average: number | null;
  streak_days: number;
  tracks: Omit<Track, 'summary'>[];
}

export interface ClassLearner {
  id: number;
  email: string;
  full_name: string;
  level: Level;
  lessons_completed: number;
  quiz_average: number | null;
  practice_average: number | null;
  last_active: string | null;
}

/* ---------- Practice ---------- */
export type ScenarioKind = 'soc' | 'grc';

export interface ScenarioSummary {
  slug: string;
  kind: ScenarioKind;
  title: string;
  summary: string;
  difficulty: string;
  task_count: number;
  best_score: number | null;
}

export interface ScenarioField {
  name: string;
  label: string;
  type: 'choice' | 'text' | 'number';
  options?: string[];
  min?: number;
  max?: number;
}

export interface SocAlert {
  time: string;
  title: string;
  source: string;
  raw_log: string;
}

export interface ScenarioTask {
  id: number | string;
  title: string;
  prompt: string;
  data: { alert?: SocAlert; context?: string } | null;
  fields: ScenarioField[];
}

export interface Scenario {
  slug: string;
  kind: ScenarioKind;
  title: string;
  summary: string;
  brief_md: string;
  tasks: ScenarioTask[];
}

export type ScenarioAnswers = Record<string, Record<string, string | number>>;

export interface ScenarioTaskResult {
  task: number | string;
  score: number;
  max: number;
  feedback: string;
  expected: Record<string, unknown>;
}

export interface ScenarioResult {
  score: number;
  max_score: number;
  results: ScenarioTaskResult[];
}

export interface Submission {
  id: number;
  scenario: string;
  title: string;
  kind: ScenarioKind;
  score: number;
  max_score: number;
  created_at: string;
}

/* ---------- Intel ---------- */
export type IntelKind = 'kev' | 'cve' | 'news' | 'advisory';
export const INTEL_KINDS: IntelKind[] = ['kev', 'cve', 'news', 'advisory'];

export interface IntelItem {
  id: number;
  source: string;
  kind: IntelKind;
  title: string;
  url: string;
  summary: string;
  published_at: string | null;
  cve_id: string | null;
  severity: string | null;
  tags: string[];
}

export interface RadarEntry {
  name: string;
  count: number;
}

export interface Digest {
  date: string;
  body_md: string;
  radar: { techniques: RadarEntry[]; vendors: RadarEntry[]; kinds: RadarEntry[] };
  model: string;
}

/* ---------- Labs ---------- */
export type Tier = 'passive' | 'active' | 'intrusive';

export interface LabTemplate {
  slug: string;
  title: string;
  summary: string;
  targets: { name: string; port: number }[];
  adapters: string[];
}

export interface AdapterArg {
  name: string;
  label: string;
  type: string;
  default?: string | number | boolean;
  options?: string[];
}

export interface Adapter {
  slug: string;
  name: string;
  tier: Tier;
  summary: string;
  explain: string;
  args: AdapterArg[];
}

export interface LabTarget {
  name: string;
  host: string;
  ip: string;
  port: number;
  url: string;
}

export interface LabInstance {
  id: number;
  template: string;
  status: 'starting' | 'running' | 'stopped' | 'failed';
  targets: LabTarget[];
  scope: string[];
  expires_at: string | null;
  created_at: string;
  error?: string;
  /** Mission slug when the lab was started from a hands-on mission. */
  mission?: string;
  /** The lab has a workbench the browser terminal can attach to. */
  has_terminal?: boolean;
}

/* ---------- Hands-on missions ---------- */
export interface MissionCard {
  slug: string;
  module: ModuleSlug;
  title: string;
  level: Level;
  lab: string;
  minutes: number;
  summary: string;
  objective_count: number;
  solved_count: number;
  points: number;
  points_earned: number;
}

export interface MissionObjective {
  key: string;
  prompt: string;
  points: number;
  hint: string;
  solved: boolean;
}

export interface MissionDetail extends MissionCard {
  brief_md: string;
  targets: { name: string; port: number }[];
  objectives: MissionObjective[];
}

export type CoachMode = 'hint' | 'explain' | 'next' | 'ask';

export type RunStatus = 'queued' | 'needs_approval' | 'blocked' | 'running' | 'done' | 'failed';

export interface Run {
  id: number;
  adapter: string;
  args: Record<string, unknown>;
  tier: Tier;
  status: RunStatus;
  blocked_reason: string | null;
  command: string;
  output: string;
  exit_code: number | null;
  created_at: string;
  finished_at: string | null;
}

export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';

export interface Finding {
  id: number;
  severity: Severity;
  title: string;
  detail: string;
  adapter: string;
  cwe: string | null;
  created_at: string;
}

/* ---------- streaming ---------- */
export interface SseEvent {
  delta?: string;
  done?: boolean;
  error?: string;
  [key: string]: unknown;
}
