// All shared data schemas for VimGame (spec §2: defined once, here).

// ───────────────────────── Vim engine ─────────────────────────

export interface Pos { line: number; col: number }

export type VimMode =
  | "normal" | "insert" | "visual" | "visual-line" | "visual-block"
  | "command" | "operator-pending" | "replace";

export type RegType = "char" | "line" | "block";
export interface Register { text: string[]; type: RegType }

export type Profile = "lazyvim" | "neovim";

export interface VimOptions {
  profile: Profile;
  ignorecase: boolean;
  smartcase: boolean;
  hlsearch: boolean;
  tabstop: number;
  shiftwidth: number;
  expandtab: boolean;
  shiftround: boolean;
  autoindent: boolean;
  smartindent: boolean;
  autopairs: boolean;
  smartEnter: boolean;
  number: boolean;
  relativenumber: boolean;
  wrapscan: boolean;
  /** Insert-mode mapping to <Esc>, e.g. "jk" (setting; "" = off). */
  escMapping: string;
}

export interface UndoEntry {
  lines: string[];
  cursor: Pos;          // cursor before the change (used to place the cursor after undo)
  modified: boolean;
}

/** A parsed normal-mode command, used for execution and for '.' repeat. */
export interface NormalCmd {
  reg: string | null;
  count: number;        // 0 = no count given
  op: string | null;    // "d" | "c" | "y" | ">" | "<" | "g~" | "gu" | "gU"
  /** Motion / text object / action key tokens. For a doubled operator ("dd") this is the op key. */
  keys: string[];
  /** Search pattern for "/" and "?" motions used with an operator. */
  search?: { pattern: string; forward: boolean };
}

export interface LastChange {
  cmd: NormalCmd;
  /** Text typed in the insert session that followed the command (literal, incl. auto-pair closers). */
  insertText: string | null;
  /** Backspaces before the insertion point during the session. */
  insertBackspaces: number;
  /** For visual-mode changes: the size of the region to re-apply at the cursor. */
  visual?: { mode: "visual" | "visual-line" | "visual-block"; lines: number; cols: number };
}

export interface VisualSel { start: Pos; end: Pos; mode: "visual" | "visual-line" | "visual-block" }

export interface VimState {
  lines: string[];
  cursor: Pos;
  /** Desired column for vertical motions (curswant). Infinity after "$". */
  desiredCol: number;
  mode: VimMode;
  /** Running one normal command from insert mode (i_CTRL-O). */
  insertOneShot: boolean;
  visualStart: Pos | null;
  lastVisual: VisualSel | null;
  /** Key tokens of the command being typed (shown as "pending" in the status line). */
  keybuf: string[];
  pending: string;
  registers: Record<string, Register>;
  undoStack: UndoEntry[];
  redoStack: UndoEntry[];
  lastChange: LastChange | null;
  lastFind: { char: string; forward: boolean; till: boolean } | null;
  lastSearch: { pattern: string; forward: boolean } | null;
  lastSubstitute: { pattern: string; replacement: string; flags: string } | null;
  searchHighlight: boolean;
  /** Command line text without the leading ':' '/' or '?'. */
  commandLine: string;
  commandType: ":" | "/" | "?" | null;
  /** Operator waiting for a "/" or "?" search motion. */
  commandPendingCmd: NormalCmd | null;
  message: string;
  messageIsError: boolean;
  modified: boolean;
  savedLines: string[];
  filename: string;
  options: VimOptions;
  /** Viewport (set by the renderer; used by H M L, Ctrl-d/u/f/b, zz). */
  topLine: number;
  viewHeight: number;
  /** Internal insert-session bookkeeping. */
  insert: InsertSession | null;
  /** Characters overwritten in Replace mode (for <BS>). */
  replaced: (string | null)[];
  /** Macro recording: the register being recorded into ("a"; uppercase appends), else null. */
  recording?: string | null;
  recordBuf?: string[];
  /** Register of the last macro run, for @@. */
  lastMacro?: string | null;
}

export interface InsertSession {
  cmd: NormalCmd | null;        // the command that started the session (for '.')
  count: number;                // repeat count (3ihi<Esc>)
  startText: string;            // buffer text (joined) when insert mode started, for computing the inserted text
  startCursor: Pos;
  autoIndentLine: number;       // line whose indent was auto-inserted and not yet typed on (-1 = none)
  escBuffer: string;            // typed prefix of the jk/jj escape mapping
  repeatOnly: boolean;          // true while replaying '.'
  visualRepeat?: LastChange["visual"];
}

export type VimEvent =
  | { type: "write"; all?: boolean }
  | { type: "quit"; force: boolean; all?: boolean }
  | { type: "bell" }
  | { type: "message"; text: string; error?: boolean }
  | { type: "revert" }
  | { type: "profile-key"; key: string };   // H/L/s/S handed to the workspace in lazyvim profile

export interface KeyResult { events: VimEvent[] }

// ───────────────────────── Commands registry (§5) ─────────────────────────

export type CommandCategory =
  | "movement" | "editing" | "visual" | "text-objects" | "search" | "buffers-windows"
  | "lazyvim" | "explorer" | "files" | "misc";

export type CommandContext = "vim" | "lazyvim" | "lazyvim-extra";
export type CommandMode = "normal" | "insert" | "visual" | "command" | "explorer" | "picker";

export interface Command {
  id: string;
  keys: string;
  seq: string[];
  name: string;
  description: string;
  keywords: string[];
  category: CommandCategory;
  context: CommandContext;
  mode: CommandMode;
  lessonId: string | null;
  tier: 1 | 2 | 3 | 4;
  example?: { before: string; after: string; keys: string };
  tip?: string;
  lazyvimNote?: string | null;
  /** Set on user-created entries (§13). */
  custom?: boolean;
}

// ───────────────────────── Lessons and tasks (§7) ─────────────────────────

export interface Track {
  id: string;
  number: number;
  title: string;
  description: string;
  lessons: Lesson[];
  /** Track 7 lessons run in the LazyVim workspace. */
  workspace?: boolean;
}

export interface Lesson {
  id: string;
  trackId: string;
  title: string;
  /** 2-6 short sentences. Inline `code` is rendered as keycaps. */
  explain: string[];
  commandIds: string[];
  example?: { before: string; after: string; keys: string };
  /** Optional demo: a start buffer and a key sequence played automatically. */
  demo?: { text: string; cursor: [number, number]; keys: string };
}

export interface TaskStart {
  text: string;
  cursor: [number, number];
  mode?: "normal" | "insert";
}

export interface Task {
  id: string;
  lessonId: string;
  prompt: string;
  start: TaskStart;
  goal: { text: string };
  goalCursor?: [number, number] | null;
  goalRegisters?: Record<string, string> | null;
  goalEvents?: ("write" | "quit")[];
  /** Required final modified flag (e.g. "save the file" tasks). */
  goalModified?: boolean;
  par: number;
  solutions: string[];
  hints: string[];
  allowed?: string[];
  restrict?: string[] | null;
  checkMode?: "flexible" | "strict";
  autopairs?: boolean;
  /** Start with the buffer marked modified (for :q / :q! tasks). */
  startModified?: boolean;
  /** Text "on disk" when startModified (what :e! reverts to). Defaults to start.text minus nothing: required with startModified. */
  savedText?: string;
  /** Vim profile for this task (default lazyvim). */
  profile?: "lazyvim" | "neovim";
  /** File name shown in the status line; its extension picks the comment style for gc. */
  filename?: string;
}

// LazyVim workspace tasks (§9.5)
export interface WsTask {
  id: string;
  lessonId: string;
  prompt: string;
  workspace: string;                // workspace id from data/workspaces
  setup?: WsSetup;
  goal: WsGoal;
  par: number;
  solutions: string[];
  hints: string[];
}

export interface WsSetup {
  open?: string[];                  // buffers to open, in order (last = current)
  current?: string;
  explorer?: boolean;               // explorer open
  focus?: "explorer" | "window";
  explorerCursor?: string;
  expanded?: string[];
  modified?: string[];              // buffers marked modified
  edits?: Record<string, string>;   // replace file content at start
  layout?: "hsplit" | "vsplit";     // split at start; the new window is current
}

export interface WsGoal {
  current?: string;
  buffers?: string[];               // exact set of open buffers (order-independent)
  buffersInclude?: string[];
  buffersExclude?: string[];
  exists?: string[];
  missing?: string[];
  explorerOpen?: boolean;
  focus?: "explorer" | "window" | "picker";
  layout?: "single" | "hsplit" | "vsplit";
  windowsShow?: string[];
  content?: Record<string, string>;
  saved?: string[];                 // not modified
  explorerCursor?: string;
}

export interface FsFile { type: "file"; content: string }
export interface FsDir { type: "dir"; children: Record<string, FsNode> }
export type FsNode = FsFile | FsDir;

export interface WorkspaceDef { id: string; name: string; description: string; root: FsDir }

// ───────────────────────── Typing (§8) ─────────────────────────

export type TextSource = "code" | "words" | "sentences" | "numbers" | "weak";
export type CodePreset =
  | "brackets" | "operators" | "punctuation" | "strings" | "naming" | "shell" | "markup" | "snippets" | "mixed";
export type CodeLang =
  | "js" | "ts" | "python" | "lua" | "bash" | "csharp" | "java" | "json" | "html" | "css" | "sql" | "markdown";

export interface CodeText {
  lang: CodeLang;
  presets: CodePreset[];
  /** One line (single-line mode) or several lines joined with "\n" (multi-line). */
  text: string;
}

export type ErrorClass =
  | "wrong" | "transposition" | "missed-shift" | "extra-shift" | "missing" | "extra";

export interface TypingErrorRec { expected: string; typed: string; prev: string; cls: ErrorClass }

export interface TypingSession {
  id: string;
  createdAt: number;
  kind: "typing";
  source: TextSource;
  preset?: CodePreset;
  lang?: CodeLang | "mixed";
  mode: "time" | "words";
  length: number;           // seconds or words
  durationMs: number;
  grossWpm: number;
  netWpm: number;
  cpm: number;
  accuracy: number;         // 0-100
  consistency: number;      // 0-100
  rawErrors: number;
  correctedErrors: number;
  transpositions: number;
  maxCombo: number;
  wpmSeries: number[];
}

export interface KeyAgg { n: number; err: number; latSum: number; latN: number }
export interface BigramAgg extends KeyAgg { trans: number }

// ───────────────────────── Persistence (§15) ─────────────────────────

export interface Settings {
  theme: string;                    // "auto" = follow prefers-color-scheme
  fontFamily: string;
  editorFontSize: number;
  uiFontSize: number;
  lineHeight: number;
  /** Colour code by language in editors, the workspace and code typing tests. */
  syntaxHighlight: boolean;
  // typing
  textSource: TextSource;
  codePreset: CodePreset;
  languages: CodeLang[];
  multiLine: boolean;
  typingAutoPairs: boolean;
  typeIndentation: boolean;
  testMode: "time" | "words";
  testLength: number;
  punctuation: boolean;
  numbers: boolean;
  capitals: boolean;
  stopOnError: boolean;
  suddenDeath: boolean;
  allowBackspace: boolean;
  showLiveWpm: boolean;
  caretStyle: "line" | "block" | "underline";
  // vim
  profile: Profile;
  autopairs: boolean;
  smartEnter: boolean;
  keyOverlay: boolean;
  /** Nerd Font icons in the LazyVim workspace. */
  nerdIcons: boolean;
  relativeNumber: boolean;
  allowArrows: boolean;
  escMapping: "" | "jk" | "jj";
  tabstop: number;
  shiftwidth: number;
  ctrlWAlternate: string;
  hintMode: "progressive" | "full";
  // other
  keyboardLayout: "qwerty" | "dvorak" | "colemak";
  sound: boolean;
  volume: number;
  keyClick: boolean;
  errorSound: boolean;
  comboSound: boolean;
  reducedMotion: boolean;
  comboFlash: boolean;
  screenShake: boolean;
  unlockAll: boolean;
  exportReminder: boolean;
  logLookups: boolean;
  /** Daily practice goal in minutes (0 = off). */
  dailyGoal: number;
  keymap: Record<string, string>;   // LazyVim action id -> keys (overrides)
}

export interface TaskAttempt {
  id: string;
  createdAt: number;
  taskId: string;
  keystrokes: number;
  par: number;
  ms: number;
  passed: boolean;
  hints: number;
  revealed: boolean;
}

export interface LessonProgress {
  /** taskId -> best result */
  tasks: Record<string, { passed: boolean; bestKeys: number; stars: number; bestRoute?: string }>;
  completed: boolean;
  stars: number;
  bestScore: number;
  completedAt?: number;
}

export interface Progress {
  lessons: Record<string, LessonProgress>;
  attempts: TaskAttempt[];
  lastLesson?: string;
}

export interface VimSession {
  id: string;
  createdAt: number;
  kind: "vim-test" | "drill" | "mixed" | "weak" | "daily" | "game" | "quiz";
  variant: string;
  score: number;
  tasks: number;
  keystrokes: number;
  par: number;
  durationMs: number;
  accuracy: number;
}

export type Activity = "lessons" | "typing" | "vim" | "games";
/** minutes = active practice time (activity.ts); byArea splits it up. */
export interface DayAgg { minutes: number; sessions: number; bestWpm: number; byArea?: Partial<Record<Activity, number>> }

export interface Stats {
  typing: TypingSession[];
  vim: VimSession[];
  keys: Record<string, KeyAgg>;
  bigrams: Record<string, BigramAgg>;
  confusions: Record<string, number>;       // "expected→typed" -> count
  errorClasses: Record<ErrorClass, number>;
  commandStats: Record<string, { attempts: number; success: number; msSum: number }>;
  lookups: { id: string; cmd: string; at: number }[];
  days: Record<string, DayAgg>;             // YYYY-MM-DD -> aggregate
  pbs: Record<string, { wpm: number; acc: number; at: number }>;
  games: Record<string, { best: number; runs: { id: string; at: number; score: number; acc: number }[] }>;
  daily: Record<string, { score: number; done: boolean }>;
}

export interface SrsItem {
  ease: number;
  intervalDays: number;
  dueAt: number;
  lastResult: "pass" | "fail" | null;
  streak: number;
  lapses: number;
  avgSolveMs: number;
  reps: number;
}

export interface Ghost { id: string; key: string; createdAt: number; score: number; events: [number, string][] }

export interface CheatsheetData {
  stars: string[];
  notes: Record<string, string>;
  custom: Command[];
  lastQuery: string;
  lastFilters: Record<string, string>;
}

export interface StoreData {
  settings: Settings;
  progress: Progress;
  stats: Stats;
  srs: Record<string, SrsItem>;
  ghosts: Ghost[];
  cheatsheet: CheatsheetData;
  meta: { lastExport: number; firstVisit: number; keyboardChecked: boolean; blockedKeys: string[]; achievements: Record<string, number> };
}

// ───────────────────────── Themes (§17) ─────────────────────────

export interface Theme {
  id: string;
  name: string;
  dark: boolean;
  vars: Record<string, string>;
}
