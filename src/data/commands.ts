// MASTER command registry (spec §5): the single source of truth for lessons, drills, cheat sheet,
// spaced repetition and weak-spot tracking. Keys use Vim notation. Checked against Neovim docs and
// lazyvim.org/keymaps (default LazyVim v14+, no extras) in December 2026.

import type { Command, CommandCategory, CommandContext, CommandMode } from "../types";
import { tokenize } from "../vim/keys";

interface Opt {
  id?: string;
  ctx?: CommandContext;
  mode?: CommandMode;
  lesson?: string | null;
  tier?: 1 | 2 | 3 | 4;
  kw?: string;
  ex?: [before: string, after: string, keys: string];
  tip?: string;
  lv?: string;
}

const list: Command[] = [];

function c(keys: string, name: string, description: string, category: CommandCategory, o: Opt = {}): void {
  const mode = o.mode ?? "normal";
  const id = o.id ?? (mode === "normal" || mode === "command" ? keys : `${mode}:${keys}`);
  const cmd: Command = {
    id, keys, seq: tokenize(keys.replace(/\{[a-z-]+\}/g, "x")), name, description,
    keywords: o.kw ? o.kw.split(",").map((s) => s.trim()).filter(Boolean) : [],
    category, context: o.ctx ?? "vim", mode, lessonId: o.lesson ?? null, tier: o.tier ?? 1,
  };
  if (o.ex) cmd.example = { before: o.ex[0], after: o.ex[1], keys: o.ex[2] };
  if (o.tip) cmd.tip = o.tip;
  if (o.lv) cmd.lazyvimNote = o.lv;
  list.push(cmd);
}

const M: CommandCategory = "movement";
const E: CommandCategory = "editing";
const V: CommandCategory = "visual";
const T: CommandCategory = "text-objects";
const S: CommandCategory = "search";
const B: CommandCategory = "buffers-windows";
const LZ: CommandCategory = "lazyvim";
const X: CommandCategory = "explorer";
const F: CommandCategory = "files";
const MI: CommandCategory = "misc";

// ───────────── Track 1: modes, saving, quitting ─────────────
c("i", "Insert before cursor", "Enter Insert mode before the character under the cursor.", E, { lesson: "t1-l1", kw: "insert,type,edit mode", ex: ["helo", "hello", "llil<Esc>"] });
c("a", "Append after cursor", "Enter Insert mode after the character under the cursor.", E, { lesson: "t1-l1", kw: "append,insert after" });
c("I", "Insert at line start", "Enter Insert mode before the first non-blank character of the line.", E, { lesson: "t1-l1", kw: "insert beginning,start of line" });
c("A", "Append at line end", "Enter Insert mode at the end of the line.", E, { lesson: "t1-l1", kw: "append end,end of line,add semicolon", ex: ["let x = 1", "let x = 1;", "A;<Esc>"] });
c("o", "Open line below", "Create a new line below the cursor (keeping indentation) and enter Insert mode.", E, { lesson: "t1-l1", kw: "new line below,open" });
c("O", "Open line above", "Create a new line above the cursor and enter Insert mode.", E, { lesson: "t1-l1", kw: "new line above,open" });
c("<Esc>", "Back to Normal mode", "Leave Insert/Visual/command-line mode and return to Normal mode. In LazyVim it also clears search highlighting.", E, { lesson: "t1-l1", kw: "escape,normal mode,exit insert,cancel", lv: "Also clears search highlight (:noh)." });
c("<C-[>", "Escape (alternative)", "Same as <Esc>; easier to reach on some keyboards.", E, { mode: "insert", kw: "escape,ctrl bracket", tier: 2 });
c(":w", "Write (save) file", "Save the current file.", F, { mode: "command", lesson: "t1-l2", kw: "save,write,store" });
c(":q", "Quit window", "Close the current window. Fails with E37 if the buffer has unsaved changes.", F, { mode: "command", lesson: "t1-l2", kw: "quit,close,exit" });
c(":wq", "Write and quit", "Save the file and close the window.", F, { mode: "command", lesson: "t1-l2", kw: "save and quit,save exit" });
c(":x", "Write if changed, then quit", "Like :wq but only writes when there are changes.", F, { mode: "command", lesson: "t1-l2", kw: "exit,save quit,xit" });
c("ZZ", "Save and close", "Normal-mode shortcut for :x.", F, { lesson: "t1-l2", kw: "save quit,exit" });
c(":q!", "Quit without saving", "Close the window and throw away unsaved changes.", F, { mode: "command", lesson: "t1-l3", kw: "quit without saving,discard,force quit,abandon" });
c("ZQ", "Quit without saving", "Normal-mode shortcut for :q!.", F, { lesson: "t1-l3", kw: "quit without saving,discard" });
c(":e!", "Revert to saved file", "Reload the file from disk, discarding unsaved changes.", F, { mode: "command", lesson: "t1-l3", kw: "revert,reload,discard changes,undo all" });
c("E37", "E37: No write since last change", "The error you get when quitting with unsaved changes. Save with :w, or quit anyway with :q!.", MI, { mode: "command", lesson: "t1-l3", kw: "error,no write since last change,cannot quit" });
c(":wa", "Write all buffers", "Save every modified buffer.", F, { mode: "command", kw: "save all", tier: 2 });
c(":qa", "Quit all", "Close all windows and quit Neovim (fails if anything is unsaved).", F, { mode: "command", kw: "quit all,exit neovim", tier: 2 });
c(":qa!", "Quit all without saving", "Quit Neovim, discarding all unsaved changes.", F, { mode: "command", kw: "force quit all,discard all", tier: 2 });
c(":wqa", "Write all and quit", "Save all modified buffers and quit.", F, { mode: "command", kw: "save all quit", tier: 2 });
c(":e {file}", "Edit a file", "Open a file by path in the current window.", F, { mode: "command", kw: "open file,edit", tier: 2 });
c(":w {file}", "Write to a new file", "Save the buffer under a new name (the buffer keeps its name).", F, { mode: "command", kw: "save as,write to", tier: 3 });
c(":sav {file}", "Save as", "Save the buffer under a new name and switch to it.", F, { mode: "command", kw: "save as,saveas", tier: 3 });
c(":r {file}", "Read file into buffer", "Insert the contents of a file below the cursor.", F, { mode: "command", kw: "insert file,read", tier: 4 });

// ───────────── Track 2: moving ─────────────
c("h", "Left", "Move one character left.", M, { lesson: "t2-l1", kw: "left,move" });
c("j", "Down", "Move one line down (keeps the column).", M, { lesson: "t2-l1", kw: "down,next line" });
c("k", "Up", "Move one line up.", M, { lesson: "t2-l1", kw: "up,previous line" });
c("l", "Right", "Move one character right.", M, { lesson: "t2-l1", kw: "right,move" });
c("{count}j", "Move with a count", "Prefix a motion with a number to repeat it: 5j moves five lines down, 3w three words.", M, { id: "count-motion", lesson: "t2-l1", kw: "count,repeat,number,5j", ex: ["a\nb\nc\nd", "a\nb\nc\nd", "3j"] });
c("w", "Next word start", "Jump to the start of the next word (letters/digits/_ or a run of punctuation).", M, { lesson: "t2-l2", kw: "word,forward,next word" });
c("W", "Next WORD start", "Jump to the start of the next WORD (anything separated by spaces).", M, { lesson: "t2-l2", kw: "WORD,big word,forward" });
c("b", "Previous word start", "Jump back to the start of the current or previous word.", M, { lesson: "t2-l2", kw: "back,word,previous" });
c("B", "Previous WORD start", "Jump back to the start of the current or previous WORD.", M, { lesson: "t2-l2", kw: "back,WORD" });
c("e", "Word end", "Jump to the end of the current or next word.", M, { lesson: "t2-l2", kw: "end of word" });
c("E", "WORD end", "Jump to the end of the current or next WORD.", M, { lesson: "t2-l2", kw: "end of WORD" });
c("ge", "Previous word end", "Jump back to the end of the previous word.", M, { lesson: "t2-l2", kw: "back end,previous end", tier: 2 });
c("gE", "Previous WORD end", "Jump back to the end of the previous WORD.", M, { kw: "back end WORD", tier: 3 });
c("0", "Line start", "Jump to the first column of the line.", M, { lesson: "t2-l3", kw: "beginning of line,home,column 0" });
c("^", "First non-blank", "Jump to the first non-blank character of the line.", M, { lesson: "t2-l3", kw: "start of text,indent,first character" });
c("$", "Line end", "Jump to the last character of the line.", M, { lesson: "t2-l3", kw: "end of line" });
c("g_", "Last non-blank", "Jump to the last non-blank character of the line.", M, { kw: "end of text,trailing", tier: 3 });
c("gg", "First line", "Go to the first line of the file (Neovim keeps the column).", M, { lesson: "t2-l3", kw: "top,beginning of file,start of file" });
c("G", "Last line", "Go to the last line of the file.", M, { lesson: "t2-l3", kw: "bottom,end of file" });
c("{n}G", "Go to line n", "Jump to line n, e.g. 42G. Same as :42.", M, { id: "nG", lesson: "t2-l3", kw: "go to line,line number,jump to line" });
c(":{n}", "Go to line n", "Jump to line n from the command line, e.g. :42<CR>.", M, { id: ":n", mode: "command", lesson: "t2-l3", kw: "go to line,line number" });
c("f{char}", "Find char forward", "Jump to the next occurrence of {char} on the line.", M, { id: "f", lesson: "t2-l4", kw: "find,jump to character,forward" });
c("F{char}", "Find char backward", "Jump to the previous occurrence of {char} on the line.", M, { id: "F", lesson: "t2-l4", kw: "find backward" });
c("t{char}", "Till char forward", "Jump to just before the next {char} on the line.", M, { id: "t", lesson: "t2-l4", kw: "till,until,before character" });
c("T{char}", "Till char backward", "Jump to just after the previous {char} on the line.", M, { id: "T", lesson: "t2-l4", kw: "till backward" });
c(";", "Repeat f/t", "Repeat the last f, F, t or T in the same direction.", M, { lesson: "t2-l4", kw: "repeat find,next" });
c(",", "Repeat f/t backwards", "Repeat the last f, F, t or T in the opposite direction.", M, { lesson: "t2-l4", kw: "repeat find reverse" });
c("%", "Matching bracket", "Jump to the matching (), [] or {}. If not on a bracket, uses the next one on the line.", M, { lesson: "t2-l5", kw: "match,bracket,parenthesis,brace,pair" });
c("}", "Next paragraph", "Jump to the next blank line (end of paragraph / code block).", M, { lesson: "t2-l5", kw: "paragraph,block,next blank line" });
c("{", "Previous paragraph", "Jump to the previous blank line.", M, { lesson: "t2-l5", kw: "paragraph back,previous block" });
c("M", "Middle of screen", "Move the cursor to the middle line of the window.", M, { lesson: "t2-l5", kw: "middle,screen" });
c("H", "Top of screen (Vim)", "In plain Vim: move to the top line of the window. In LazyVim: previous buffer.", M, { kw: "high,top of screen", tier: 2, lv: "In LazyVim, H (Shift-h) goes to the previous buffer. Use zt / Ctrl-u instead." });
c("L", "Bottom of screen (Vim)", "In plain Vim: move to the bottom line of the window. In LazyVim: next buffer.", M, { kw: "low,bottom of screen", tier: 2, lv: "In LazyVim, L (Shift-l) goes to the next buffer." });
c("zz", "Center the cursor line", "Scroll so the cursor line is in the middle of the window.", M, { lesson: "t2-l5", kw: "center,scroll,middle" });
c("zt", "Cursor line to top", "Scroll so the cursor line is at the top of the window.", M, { kw: "scroll top", tier: 2 });
c("zb", "Cursor line to bottom", "Scroll so the cursor line is at the bottom of the window.", M, { kw: "scroll bottom", tier: 2 });
c("<C-d>", "Half page down", "Scroll half a window down and move the cursor with it.", M, { lesson: "t2-l5", kw: "scroll down,page down,half page" });
c("<C-u>", "Half page up", "Scroll half a window up and move the cursor with it.", M, { lesson: "t2-l5", kw: "scroll up,page up,half page" });
c("<C-f>", "Page down", "Scroll a full page forward.", M, { kw: "page down,forward", tier: 2 });
c("<C-b>", "Page up", "Scroll a full page back.", M, { kw: "page up,back", tier: 2 });
c("<C-e>", "Scroll line down", "Scroll the window one line down without moving the cursor.", M, { kw: "scroll", tier: 3 });
c("<C-y>", "Scroll line up", "Scroll the window one line up without moving the cursor.", M, { kw: "scroll", tier: 3 });
c("+", "Next line first non-blank", "Move to the first non-blank character of the next line (also <CR>).", M, { kw: "next line,enter", tier: 3 });
c("-", "Previous line first non-blank", "Move to the first non-blank character of the previous line.", M, { kw: "previous line", tier: 3 });
c("gj", "Down display line", "Move down one screen line (useful with wrapped lines; LazyVim maps j to this when no count is given).", M, { kw: "wrapped line,display line", tier: 3 });
c("gm", "Middle of screen line", "Move to the middle of the screen line.", M, { kw: "middle column", tier: 4 });
c("|", "Go to column", "Go to column {count}, e.g. 20|.", M, { kw: "column,bar", tier: 4 });

// ───────────── Track 3: editing ─────────────
c("x", "Delete character", "Delete the character under the cursor (same as dl).", E, { lesson: "t3-l1", kw: "delete char,remove character" });
c("X", "Delete character before", "Delete the character before the cursor (same as dh).", E, { lesson: "t3-l1", kw: "backspace,delete before" });
c("dd", "Delete line", "Delete the current line (linewise; paste it back with p).", E, { lesson: "t3-l1", kw: "delete line,remove line,cut line" });
c("D", "Delete to end of line", "Delete from the cursor to the end of the line (same as d$).", E, { lesson: "t3-l1", kw: "delete rest of line,truncate" });
c("dw", "Delete word", "Delete from the cursor to the start of the next word.", E, { lesson: "t3-l1", kw: "delete word,remove word", ex: ["one two three", "two three", "dw"] });
c("db", "Delete word backward", "Delete from the start of the word to the cursor.", E, { lesson: "t3-l1", kw: "delete back" });
c("de", "Delete to word end", "Delete from the cursor to the end of the word.", E, { lesson: "t3-l1", kw: "delete end of word" });
c("d$", "Delete to end of line", "Delete from the cursor to the end of the line.", E, { lesson: "t3-l1", kw: "delete end" });
c("d0", "Delete to line start", "Delete from the start of the line to the cursor.", E, { lesson: "t3-l1", kw: "delete beginning" });
c("d{motion}", "Delete with a motion", "d plus any motion deletes the text the motion moves over: dj, dG, dfx, d}, d/foo.", E, { id: "d-motion", lesson: "t3-l1", kw: "operator,delete motion" });
c("dG", "Delete to end of file", "Delete from the current line to the last line.", E, { kw: "delete to bottom", tier: 2 });
c("dgg", "Delete to start of file", "Delete from the first line to the current line.", E, { kw: "delete to top", tier: 2 });
c("dj", "Delete this and next line", "Delete the current line and the line below (linewise motion).", E, { kw: "delete two lines", tier: 2 });
c("cw", "Change word", "Delete to the end of the word and enter Insert mode (behaves like ce).", E, { lesson: "t3-l2", kw: "change word,replace word,rename" });
c("cc", "Change line", "Replace the whole line's text (keeping indentation) and enter Insert mode.", E, { lesson: "t3-l2", kw: "change line,rewrite line" });
c("C", "Change to end of line", "Delete from the cursor to the end of the line and enter Insert mode.", E, { lesson: "t3-l2", kw: "change rest of line" });
c("ce", "Change to word end", "Change from the cursor to the end of the word.", E, { lesson: "t3-l2", kw: "change end" });
c("cl", "Change character", "Delete the character under the cursor and enter Insert mode (what s does in plain Vim).", E, { lesson: "t3-l2", kw: "substitute character,replace char" });
c("c{motion}", "Change with a motion", "c plus a motion deletes the text and enters Insert mode: ct), c$, cb.", E, { id: "c-motion", lesson: "t3-l2", kw: "operator,change motion" });
c("s", "Substitute char (Vim) / Flash (LazyVim)", "Plain Vim: delete a character and insert (cl). LazyVim: Flash jump to any visible location.", E, { kw: "substitute,flash,jump", tier: 2, lv: "In LazyVim, s starts a Flash jump. Use cl to change one character." });
c("S", "Substitute line (Vim) / Flash Treesitter", "Plain Vim: change the whole line (cc). LazyVim: Flash Treesitter selection.", E, { kw: "substitute line,flash treesitter", tier: 3, lv: "In LazyVim, S is Flash Treesitter. Use cc to change a line." });
c("r{char}", "Replace character", "Replace the character under the cursor with {char} without entering Insert mode.", E, { id: "r", lesson: "t3-l3", kw: "replace character,overwrite one" });
c("R", "Replace mode", "Enter Replace mode: typed characters overwrite existing ones; <BS> restores them.", E, { lesson: "t3-l3", kw: "overwrite,replace mode,overtype" });
c("J", "Join lines", "Join the next line onto this one with a single space.", E, { lesson: "t3-l3", kw: "join,merge lines,combine lines" });
c("gJ", "Join without spaces", "Join the next line onto this one without adding or removing spaces.", E, { kw: "join raw", tier: 2 });
c("~", "Toggle case", "Switch the case of the character under the cursor and move right.", E, { lesson: "t3-l3", kw: "case,uppercase,lowercase,capitalize" });
c("g~{motion}", "Toggle case with motion", "Toggle case over a motion, e.g. g~iw.", E, { id: "g~", lesson: "t3-l8", kw: "case operator", tier: 3 });
c("gU{motion}", "Uppercase with motion", "Make text uppercase over a motion, e.g. gUiw. gUU for the line.", E, { id: "gU", lesson: "t3-l8", kw: "uppercase,upper,caps", tier: 3 });
c("gu{motion}", "Lowercase with motion", "Make text lowercase over a motion, e.g. guiw. guu for the line.", E, { id: "gu", lesson: "t3-l8", kw: "lowercase,lower", tier: 3 });
c("u", "Undo", "Undo the last change. An entire insert session counts as one change.", E, { lesson: "t3-l4", kw: "undo,revert change" });
c("<C-r>", "Redo", "Redo the last undone change.", E, { lesson: "t3-l4", kw: "redo" });
c(".", "Repeat last change", "Repeat the last change (operator+motion, insert, x, p...). A new count replaces the old one.", E, { lesson: "t3-l4", kw: "repeat,dot,again" });
c("U", "Undo line", "Undo all recent changes on one line (rarely needed).", E, { kw: "undo line", tier: 4 });
c("3dd", "Delete 3 lines", "A count before dd deletes that many lines.", E, { lesson: "t3-l5", kw: "delete lines,count" });
c("d3w", "Delete 3 words", "A count inside an operator repeats the motion: d3w deletes three words (2d3w deletes six).", E, { lesson: "t3-l5", kw: "delete words,count" });
c("2cw", "Change 2 words", "Change two words at once.", E, { lesson: "t3-l5", kw: "change words,count" });
c(">>", "Indent line", "Shift the line right by one shiftwidth (2 spaces in LazyVim).", E, { lesson: "t3-l6", kw: "indent,shift right,tab" });
c("<<", "Unindent line", "Shift the line left by one shiftwidth.", E, { lesson: "t3-l6", kw: "unindent,dedent,shift left,outdent" });
c(">{motion}", "Indent with a motion", "Indent the lines covered by a motion, e.g. >ip, >j.", E, { id: ">", kw: "indent block", tier: 2 });
c("=", "Re-indent", "Re-indent lines using the file type's rules, e.g. =ip or gg=G.", E, { kw: "auto indent,format indent", tier: 3 });
c("<C-a>", "Increment number", "Add one (or the count) to the number at or after the cursor.", E, { lesson: "t3-l8", kw: "increment,add,number,plus", tier: 3 });
c("<C-x>", "Decrement number", "Subtract one (or the count) from the number at or after the cursor.", E, { lesson: "t3-l8", kw: "decrement,subtract,number,minus", tier: 3 });
c("<C-s>", "Save file (LazyVim)", "LazyVim: save the file from Normal, Insert or Visual mode (leaves Insert mode).", F, { ctx: "lazyvim", lesson: "t3-l7", kw: "save,write,ctrl s", tier: 1 });
c("gi", "Insert where you left off", "Enter Insert mode where you last stopped inserting.", E, { kw: "insert last position", tier: 3 });
c("gI", "Insert at column 1", "Enter Insert mode at the very first column.", E, { kw: "insert column 0", tier: 4 });
c("<C-o>", "One normal command", "In Insert mode: run one Normal-mode command, then continue inserting.", E, { id: "i:<C-o>", mode: "insert", lesson: "t3-l7", kw: "insert normal,one command" });
c("<C-w>", "Delete word before cursor", "In Insert mode: delete the word before the cursor (browsers may close the tab instead; use the app's editor carefully).", E, { id: "i:<C-w>", mode: "insert", kw: "delete word insert", tier: 2 });
c("<C-u>", "Delete to line start", "In Insert mode: delete the text before the cursor on this line.", E, { id: "i:<C-u>", mode: "insert", kw: "delete line insert", tier: 2 });
c("<BS>", "Backspace", "Delete the character before the cursor. Inside an empty auto-pair like (|) it deletes both.", E, { id: "i:<BS>", mode: "insert", lesson: "t3-l7", kw: "backspace,delete pair" });
c("<C-r>{reg}", "Insert a register", "In Insert mode: insert the contents of a register, e.g. <C-r>\" or <C-r>0.", E, { id: "i:<C-r>", mode: "insert", kw: "paste in insert,register", tier: 3 });
c("<C-t>", "Indent in Insert mode", "In Insert mode: indent the current line.", E, { id: "i:<C-t>", mode: "insert", kw: "indent insert", tier: 4 });
c("<C-d>", "Unindent in Insert mode", "In Insert mode: remove one indent from the current line.", E, { id: "i:<C-d>", mode: "insert", kw: "dedent insert", tier: 4 });
c("<C-n>", "Completion (next)", "In Insert mode: select the next completion item (LazyVim shows completions automatically).", E, { id: "i:<C-n>", mode: "insert", ctx: "lazyvim", kw: "complete,autocomplete", tier: 3 });
c("( auto-pair", "Auto-closing brackets", "Typing ( [ { or a quote inserts the closer too (mini.pairs). Type the closer yourself to move over it.", E, { id: "i:autopair", mode: "insert", ctx: "lazyvim", lesson: "t3-l7", kw: "autopair,auto close,brackets,mini.pairs" });
c(") overtype", "Overtype a closer", "Typing ) ] } or a quote when the same character is next just moves over it, so foo(bar) types cleanly.", E, { id: "i:overtype", mode: "insert", ctx: "lazyvim", lesson: "t3-l7", kw: "overtype,skip closer" });
c("{<CR>", "Enter between braces", "Pressing Enter between {} opens an indented block with the closer on its own line.", E, { id: "i:brace-enter", mode: "insert", ctx: "lazyvim", lesson: "t3-l7", kw: "block,new block,brace enter" });

// ───────────── Track 4: yank, put, visual ─────────────
c("yy", "Yank line", "Copy the current line (linewise).", E, { lesson: "t4-l1", kw: "copy line,yank" });
c("yw", "Yank word", "Copy from the cursor to the start of the next word.", E, { lesson: "t4-l1", kw: "copy word" });
c("y$", "Yank to end of line", "Copy from the cursor to the end of the line.", E, { lesson: "t4-l1", kw: "copy to end" });
c("Y", "Yank to end of line", "In Neovim, Y is y$ (in old Vim it was yy).", E, { lesson: "t4-l1", kw: "copy rest of line" });
c("y{motion}", "Yank with a motion", "y plus any motion or text object copies text: yiw, yap, y}.", E, { id: "y-motion", lesson: "t4-l1", kw: "copy operator" });
c("p", "Put after", "Paste after the cursor (charwise) or below the line (linewise).", E, { lesson: "t4-l1", kw: "paste,put" });
c("P", "Put before", "Paste before the cursor (charwise) or above the line (linewise).", E, { lesson: "t4-l1", kw: "paste before,put above" });
c("gp", "Put and move after", "Like p but leaves the cursor just after the pasted text.", E, { kw: "paste move", tier: 3 });
c("ddp", "Swap lines", "Delete a line and paste it below the next one: swaps two lines.", E, { lesson: "t4-l1", kw: "swap lines,move line down" });
c("xp", "Swap characters", "Delete a character and paste it after the next: fixes typos like teh → the.", E, { lesson: "t4-l1", kw: "swap characters,transpose,typo" });
c("v", "Visual mode", "Start selecting characters; motions extend the selection.", V, { lesson: "t4-l2", kw: "select,visual,highlight" });
c("V", "Visual Line mode", "Start selecting whole lines.", V, { lesson: "t4-l2", kw: "select lines,line selection" });
c("<C-v>", "Visual Block mode", "Start selecting a rectangular block (columns).", V, { lesson: "t4-l3", kw: "block,column,rectangle select" });
c("d", "Delete selection", "In Visual mode: delete the selection.", V, { id: "v:d", mode: "visual", lesson: "t4-l2", kw: "delete selection,cut" });
c("y", "Yank selection", "In Visual mode: copy the selection.", V, { id: "v:y", mode: "visual", lesson: "t4-l2", kw: "copy selection" });
c("c", "Change selection", "In Visual mode: delete the selection and enter Insert mode.", V, { id: "v:c", mode: "visual", lesson: "t4-l2", kw: "change selection,replace selection" });
c(">", "Indent selection", "In Visual mode: indent the selected lines. LazyVim keeps the selection so you can press > again.", V, { id: "v:>", mode: "visual", lesson: "t3-l6", kw: "indent selection", lv: "Selection stays active after > and < (mapped to >gv / <gv)." });
c("<", "Unindent selection", "In Visual mode: unindent the selected lines.", V, { id: "v:<", mode: "visual", lesson: "t3-l6", kw: "unindent selection" });
c("~", "Toggle case of selection", "In Visual mode: switch case of the selection. u lowercases, U uppercases.", V, { id: "v:~", mode: "visual", lesson: "t4-l3", kw: "case selection" });
c("U", "Uppercase selection", "In Visual mode: make the selection uppercase.", V, { id: "v:U", mode: "visual", lesson: "t4-l3", kw: "uppercase selection" });
c("u", "Lowercase selection", "In Visual mode: make the selection lowercase.", V, { id: "v:u", mode: "visual", lesson: "t4-l3", kw: "lowercase selection" });
c("r{char}", "Replace selection characters", "In Visual mode: replace every selected character with {char}.", V, { id: "v:r", mode: "visual", lesson: "t4-l3", kw: "replace all characters" });
c("J", "Join selected lines", "In Visual mode: join all selected lines.", V, { id: "v:J", mode: "visual", kw: "join lines", tier: 2 });
c("o", "Other end of selection", "In Visual mode: move the cursor to the other end of the selection.", V, { id: "v:o", mode: "visual", lesson: "t4-l4", kw: "swap ends,other end" });
c("gv", "Reselect", "Select the previous Visual area again.", V, { lesson: "t4-l4", kw: "reselect,last selection" });
c("p", "Replace selection", "In Visual mode: replace the selection with the register. The replaced text goes into the unnamed register.", V, { id: "v:p", mode: "visual", lesson: "t4-l4", kw: "paste over,replace selection" });
c("P", "Replace selection, keep register", "In Visual mode: replace the selection without overwriting the unnamed register (paste the same text repeatedly).", V, { id: "v:P", mode: "visual", lesson: "t4-l4", kw: "paste over keep" });
c("\"0p", "Paste last yank", "Register 0 always holds the last yank, even after deletes. The fix for 'I deleted something and lost my copy'.", E, { id: "\"0p", lesson: "t4-l4", kw: "register 0,yank register,lost copy" });
c(":", "Command on selection", "In Visual mode: open the command line with '<,'> so commands apply to the selected lines.", V, { id: "v::", mode: "visual", lesson: "t6-l3", kw: "range selection" });
c("$", "Block to end of lines", "In Visual Block mode: extend the block to the end of every line.", V, { id: "v:$", mode: "visual", lesson: "t4-l3", kw: "block end of line", tier: 2 });
c("I", "Block insert", "In Visual Block mode: insert text on every selected line (not simulated in v1).", V, { id: "v:I", mode: "visual", kw: "multi-line insert,column insert", tier: 3 });
c("A", "Block append", "In Visual Block mode: append text on every selected line (not simulated in v1).", V, { id: "v:A", mode: "visual", kw: "multi-line append", tier: 3 });
c("O", "Other corner of block", "In Visual Block mode: move to the other corner on the same line.", V, { id: "v:O", mode: "visual", kw: "block corner", tier: 4 });

// ───────────── Track 5: text objects ─────────────
c("iw", "inner word", "The word under the cursor (no surrounding space). Use with d, c, y, v: ciw, diw.", T, { lesson: "t5-l1", kw: "word object,inner word" });
c("aw", "a word", "The word plus trailing (or leading) space: daw removes a word cleanly.", T, { lesson: "t5-l1", kw: "word with space" });
c("iW", "inner WORD", "The WORD under the cursor (anything between spaces).", T, { kw: "WORD object", tier: 2 });
c("aW", "a WORD", "The WORD plus surrounding space.", T, { kw: "WORD with space", tier: 2 });
c("ip", "inner paragraph", "The paragraph (block of non-blank lines) under the cursor.", T, { lesson: "t5-l1", kw: "paragraph,block,function body" });
c("ap", "a paragraph", "The paragraph plus the blank lines after it.", T, { lesson: "t5-l1", kw: "paragraph with blank" });
c("ciw", "Change inner word", "Delete the word under the cursor and enter Insert mode.", T, { lesson: "t5-l1", kw: "change word,rename,replace word", ex: ["let count = 1", "let total = 1", "wciwtotal<Esc>"], tip: "Works anywhere on the word, not just at the start." });
c("diw", "Delete inner word", "Delete the word under the cursor, leaving the spaces.", T, { lesson: "t5-l1", kw: "delete word" });
c("daw", "Delete a word", "Delete the word and one side's space.", T, { lesson: "t5-l1", kw: "delete word cleanly" });
c("dap", "Delete a paragraph", "Delete the paragraph and the blank line after it.", T, { lesson: "t5-l1", kw: "delete paragraph,delete block" });
c("yap", "Yank a paragraph", "Copy the paragraph and its trailing blank lines.", T, { lesson: "t5-l1", kw: "copy paragraph,copy function" });
c("i\"", "inner double quotes", "Text inside \"...\". If the cursor is before the quotes, Vim uses the next string on the line.", T, { lesson: "t5-l2", kw: "string,quotes,inside quotes" });
c("a\"", "a double-quoted string", "The string including the quotes (and trailing space).", T, { lesson: "t5-l2", kw: "string with quotes" });
c("i'", "inner single quotes", "Text inside '...'.", T, { lesson: "t5-l2", kw: "single quotes" });
c("a'", "a single-quoted string", "The '...' string including the quotes.", T, { lesson: "t5-l2", kw: "single quoted" });
c("i`", "inner backticks", "Text inside `...` (template strings, Markdown code).", T, { kw: "backtick,template string", tier: 2 });
c("a`", "a backtick string", "The `...` string including the backticks.", T, { kw: "backtick", tier: 2 });
c("ci\"", "Change inside quotes", "Replace the text of a string: ci\" then type.", T, { lesson: "t5-l2", kw: "change string,replace string", ex: ["x = \"hello\"", "x = \"world\"", "ci\"world<Esc>"] });
c("di\"", "Delete inside quotes", "Empty a string: \"hello\" → \"\".", T, { lesson: "t5-l2", kw: "empty string,clear string" });
c("i(", "inner parentheses", "Text inside (...). Also i). In LazyVim it also works before the parentheses: it uses the next ( ) on the line.", T, { lesson: "t5-l3", kw: "parentheses,arguments,parens,inside brackets" });
c("a(", "a parenthesized block", "The (...) including the parentheses. Also ab.", T, { lesson: "t5-l3", kw: "with parentheses" });
c("i{", "inner braces", "Text inside {...}. Multi-line blocks select whole lines. Also iB.", T, { lesson: "t5-l3", kw: "braces,curly,block,function body" });
c("a{", "a braced block", "The {...} including the braces. Also aB.", T, { lesson: "t5-l3", kw: "with braces" });
c("iB", "inner Block {}", "Same as i{.", T, { kw: "block braces", tier: 2 });
c("i[", "inner brackets", "Text inside [...].", T, { lesson: "t5-l3", kw: "square brackets,array,index" });
c("a[", "a bracketed block", "The [...] including the brackets.", T, { lesson: "t5-l3", kw: "with brackets" });
c("i<", "inner angle brackets", "Text inside <...> (generics, HTML tags themselves).", T, { lesson: "t5-l3", kw: "angle brackets,generics" });
c("a<", "an angle-bracket block", "The <...> including the angle brackets.", T, { kw: "with angle brackets", tier: 2 });
c("ci(", "Change inside parentheses", "Replace a function's arguments: foo(a, b) → foo(x).", T, { lesson: "t5-l3", kw: "change arguments,change params" });
c("di(", "Delete inside parentheses", "Remove the arguments: foo(a, b) → foo().", T, { lesson: "t5-l3", kw: "delete arguments" });
c("ci{", "Change inside braces", "Replace the body of a block.", T, { lesson: "t5-l3", kw: "change body,change block" });
c("it", "inner tag", "Text between an HTML/XML opening and closing tag.", T, { lesson: "t5-l4", tier: 3, kw: "html tag,xml,tag content" });
c("ia", "inner argument", "One function argument or list item, without its comma (LazyVim, mini.ai).", T, { lesson: "t5-l6", tier: 2, kw: "argument,parameter,list item,mini.ai", lv: "mini.ai text object; not in plain Vim." });
c("aa", "an argument", "An argument with its comma and space: daa on b in f(a, b, c) gives f(a, c).", T, { lesson: "t5-l6", tier: 2, kw: "argument,delete argument,mini.ai", lv: "mini.ai text object; not in plain Vim." });
c("iq", "inner any quote", "Inside the nearest \"…\", '…' or `…`, whichever kind it is (LazyVim, mini.ai).", T, { lesson: "t5-l6", tier: 2, kw: "quote,string,any quote,mini.ai", lv: "mini.ai text object; not in plain Vim." });
c("aq", "any quote, with quotes", "The nearest string including its quotes.", T, { lesson: "t5-l6", tier: 3, kw: "quote,string,mini.ai", lv: "mini.ai text object; not in plain Vim." });
c("ib", "inner any bracket", "Inside the nearest ( ), [ ] or { } (LazyVim). In plain Vim ib means parentheses only.", T, { lesson: "t5-l6", tier: 2, kw: "bracket,any bracket,mini.ai", lv: "mini.ai makes b any bracket." });
c("iu", "inner function call", "The arguments of the function call under the cursor: ciu in max(a, b).", T, { lesson: "t5-l6", tier: 3, kw: "function call,usage,mini.ai", lv: "LazyVim's u object (mini.ai function_call)." });
c("au", "a function call", "The whole call, name included: dau on max(a, b) removes it. aU stops at a dot (log, not console.log).", T, { lesson: "t5-l6", tier: 3, kw: "function call,usage,mini.ai", lv: "LazyVim's u object (mini.ai function_call)." });
c("ag", "the whole buffer", "Everything in the file: yag copies it all, dag clears it. ig skips blank lines at the edges.", T, { lesson: "t5-l6", tier: 3, kw: "entire file,select all,whole buffer,mini.ai", lv: "LazyVim's g object." });
c("id", "digits", "The number under or after the cursor: cid9000.", T, { lesson: "t5-l6", tier: 3, kw: "number,digits,mini.ai", lv: "LazyVim's d object." });
c("ie", "word part", "One part of a camelCase or snake_case name: cie on User in getUserName.", T, { lesson: "t5-l6", tier: 3, kw: "camelcase,snake case,subword,mini.ai", lv: "LazyVim's e object." });
c("gsa{motion}{char}", "Add surrounding", "Surround a motion or text object: gsaiw\" puts quotes around a word. ( adds spaces inside, ) doesn't. In Visual mode: gsa\".", E, { id: "gsa", lesson: "t5-l7", ctx: "lazyvim-extra", tier: 3, kw: "surround,add quotes,wrap,parentheses around,mini.surround", lv: "LazyVim Extra: enable coding.mini-surround in :LazyExtras. vim-surround users know it as ys." });
c("gsd{char}", "Delete surrounding", "Remove the surrounding pair: gsd\" turns \"hi\" into hi. Also finds the next pair on the line.", E, { id: "gsd", lesson: "t5-l7", ctx: "lazyvim-extra", tier: 3, kw: "surround,remove quotes,unwrap,mini.surround", lv: "LazyVim Extra (coding.mini-surround). ds in vim-surround." });
c("gsr{old}{new}", "Replace surrounding", "Change one pair to another: gsr'\" swaps single quotes for double.", E, { id: "gsr", lesson: "t5-l7", ctx: "lazyvim-extra", tier: 3, kw: "surround,change quotes,swap brackets,mini.surround", lv: "LazyVim Extra (coding.mini-surround). cs in vim-surround." });
c("at", "a tag block", "The whole element including its tags.", T, { lesson: "t5-l4", tier: 3, kw: "html element,whole tag" });
c("cit", "Change inside tag", "Replace an element's content: <b>old</b> → <b>new</b>.", T, { lesson: "t5-l4", tier: 3, kw: "change html,change tag text" });
c("is", "inner sentence", "The sentence under the cursor (optional; simplified).", T, { kw: "sentence", tier: 4 });
c("as", "a sentence", "The sentence plus trailing space.", T, { kw: "sentence", tier: 4 });

// ───────────── Track 6: search and replace ─────────────
c("/{pattern}", "Search forward", "Search forward for a pattern. Press Enter to jump. LazyVim ignores case unless you type a capital (smartcase).", S, { id: "/", lesson: "t6-l1", kw: "search,find,look for" });
c("?{pattern}", "Search backward", "Search backward for a pattern.", S, { id: "?", lesson: "t6-l1", kw: "search backward,reverse search" });
c("n", "Next match", "Go to the next match. In LazyVim, n always goes down the file (even after ?).", S, { lesson: "t6-l1", kw: "next result,repeat search", lv: "n always searches forward and N always backward, whatever direction the last search used." });
c("N", "Previous match", "Go to the previous match. In LazyVim, N always goes up the file.", S, { lesson: "t6-l1", kw: "previous result" });
c("*", "Search word under cursor", "Search forward for the whole word under the cursor.", S, { lesson: "t6-l1", kw: "search word,find usages,star" });
c("#", "Search word backward", "Search backward for the whole word under the cursor.", S, { lesson: "t6-l1", kw: "search word back,hash" });
c("g*", "Search word (partial)", "Like * but also matches inside longer words.", S, { kw: "search partial", tier: 4 });
c(":noh", "Clear search highlight", "Turn off highlighting of the last search (until the next search). LazyVim: <Esc> does this too.", S, { mode: "command", lesson: "t6-l1", kw: "no highlight,clear highlight,nohlsearch" });
c(":s/old/new/", "Substitute on line", "Replace the first match on the current line.", S, { id: ":s", mode: "command", lesson: "t6-l2", kw: "replace,substitute,find and replace" });
c(":s/old/new/g", "Substitute all on line", "Replace every match on the current line (g = global within the line).", S, { id: ":s-g", mode: "command", lesson: "t6-l2", kw: "replace all line" });
c(":%s/old/new/g", "Substitute in whole file", "Replace every match in the file. % means all lines.", S, { id: ":%s", mode: "command", lesson: "t6-l2", kw: "replace all,find and replace file,rename everywhere" });
c(":%s/old/new/gc", "Substitute with confirm", "Replace in the whole file, asking y/n for each match (not simulated in v1).", S, { id: ":%s-gc", mode: "command", tier: 3, kw: "confirm replace" });
c(":s///i", "Substitute ignoring case", "The i flag ignores case; I makes it case sensitive.", S, { id: ":s-i", mode: "command", lesson: "t6-l2", kw: "case insensitive replace" });
c(":1,5s/a/b/", "Substitute in a line range", "Replace only in lines 1 to 5. Also . (current line), $ (last line), .,+3.", S, { id: ":range-s", mode: "command", lesson: "t6-l3", kw: "range,lines" });
c(":'<,'>s/a/b/", "Substitute in selection", "After selecting lines in Visual mode, : fills in '<,'> so the substitute only affects the selection.", S, { id: ":visual-s", mode: "command", lesson: "t6-l3", kw: "replace in selection" });
c("&", "Repeat substitute", "Repeat the last :s on the current line (Neovim: with the same flags).", S, { kw: "repeat replace", tier: 3 });
c("\\<word\\>", "Whole-word pattern", "In a pattern, \\< and \\> match the start and end of a word: /\\<id\\> won't match 'width'.", S, { id: "re:word", mode: "command", lesson: "t6-l4", kw: "word boundary,regex" });
c("\\(...\\)", "Capture group", "Group part of a pattern; use \\1, \\2 in the replacement.", S, { id: "re:group", mode: "command", lesson: "t6-l4", kw: "group,capture,backreference,regex" });
c("&", "Whole match in replacement", "In the replacement, & is the whole matched text: :s/\\d\\+/[&]/.", S, { id: "re:amp", mode: "command", lesson: "t6-l4", kw: "matched text" });
c("\\r", "Newline in replacement", "In the replacement, \\r inserts a line break: :s/, /,\\r/g.", S, { id: "re:newline", mode: "command", lesson: "t6-l4", kw: "line break,split lines" });
c(".*", "Any characters", "In a pattern, . matches any character and * repeats the previous item.", S, { id: "re:dotstar", mode: "command", lesson: "t6-l4", kw: "wildcard,regex" });
c("\\d \\s \\w", "Character classes", "\\d digit, \\s space/tab, \\w word character. \\+ means one or more.", S, { id: "re:classes", mode: "command", lesson: "t6-l4", kw: "digit,whitespace,regex" });
c(":g/pat/d", "Delete matching lines", "Run a command on every line matching a pattern, e.g. delete all console.log lines (not simulated).", S, { id: ":g", mode: "command", tier: 4, kw: "global,delete lines matching" });
c(":v/pat/d", "Delete non-matching lines", "Like :g but for lines that do NOT match (not simulated).", S, { id: ":v", mode: "command", tier: 4, kw: "inverse global" });
c("<Space>sr", "Search and replace (grug-far)", "LazyVim: open the project-wide search & replace panel.", S, { ctx: "lazyvim", tier: 3, kw: "project replace,grug far,replace in files" });

// ───────────── other ex commands ─────────────
c(":d", "Delete lines (ex)", "Delete lines with a range: :5,10d, :.,$d.", E, { id: ":d", mode: "command", tier: 3, kw: "delete range" });
c(":y", "Yank lines (ex)", "Yank lines with a range: :1,3y.", E, { id: ":y", mode: "command", tier: 3, kw: "copy range" });
c(":m {addr}", "Move lines", "Move lines below another line: :m0 (to top), :m$ (to bottom), :m+1 (down one).", E, { id: ":m", mode: "command", tier: 3, kw: "move line,move block" });
c(":t {addr}", "Copy lines", "Copy lines below another line: :t. duplicates the current line. Also :co.", E, { id: ":t", mode: "command", tier: 3, kw: "duplicate line,copy line" });
c(":j", "Join lines (ex)", "Join lines in a range.", E, { id: ":j", mode: "command", tier: 4, kw: "join range" });
c(":set ic", "Ignore case", "Make searches ignore case (LazyVim already sets ignorecase + smartcase).", MI, { id: ":set-ic", mode: "command", tier: 3, kw: "ignorecase,case" });
c(":set nu", "Line numbers", "Show line numbers. :set rnu for relative numbers (LazyVim shows both).", MI, { id: ":set-nu", mode: "command", tier: 3, kw: "number,line numbers,relative" });
c(":set hls", "Highlight search", "Highlight all search matches.", MI, { id: ":set-hls", mode: "command", tier: 4, kw: "hlsearch" });
c(":h {topic}", "Help", "Open Vim's help, e.g. :h ciw, :h text-objects.", MI, { id: ":h", mode: "command", tier: 2, kw: "help,docs,manual" });

// ───────────── registers (reference / later) ─────────────
c("\"{a-z}y", "Yank into named register", "Prefix with \"a to use register a: \"ayy, then \"ap to paste it.", E, { id: "\"a", lesson: "t4-l5", tier: 3, kw: "named register,clipboard slot" });
c("\"{A-Z}y", "Append to register", "An uppercase register name appends: \"Ayy adds a line to register a.", E, { id: "\"A", lesson: "t4-l5", tier: 4, kw: "append register" });
c("\"_d", "Delete without yanking", "The black hole register: \"_dd deletes without touching your clipboard.", E, { id: "\"_", lesson: "t4-l5", tier: 3, kw: "black hole,delete without copy" });
c("\"+y", "Yank to system clipboard", "Copy to the OS clipboard (LazyVim syncs the unnamed register with the clipboard by default).", E, { id: "\"+", ctx: "vim", tier: 2, kw: "system clipboard,copy to clipboard" });
c("\"1p", "Paste older delete", "Registers 1-9 hold the last nine linewise/large deletes. \"1p then . pastes \"2, \"3...", E, { id: "\"1", lesson: "t4-l5", tier: 4, kw: "numbered registers,delete history" });
c(":reg", "Show registers", "List the contents of all registers.", E, { id: ":reg", mode: "command", tier: 3, kw: "registers,list clipboard" });

// ───────────── marks and jumps (later), macros ─────────────
c("m{a-z}", "Set mark", "Set a mark at the cursor, e.g. ma.", MI, { id: "m", tier: 3, kw: "mark,bookmark" });
c("'{a-z}", "Jump to mark line", "Jump to the line of a mark, e.g. 'a.", MI, { id: "'", tier: 3, kw: "go to mark" });
c("`{a-z}", "Jump to mark position", "Jump to the exact position of a mark.", MI, { id: "`", tier: 3, kw: "go to mark exact" });
c("``", "Jump back", "Jump back to where you were before the last jump.", MI, { tier: 3, kw: "previous position" });
c("`.", "Last change position", "Jump to the position of the last change.", MI, { tier: 3, kw: "last edit" });
c("<C-o>", "Jump list back", "Go back to the previous location in the jump list.", MI, { tier: 2, kw: "go back,jump back,previous location" });
c("<C-i>", "Jump list forward", "Go forward in the jump list (also <Tab>).", MI, { tier: 2, kw: "go forward,jump forward" });
c("q{a-z}", "Record macro", "Start recording keystrokes into a register; press q again to stop. qA appends to macro a.", MI, { id: "q", lesson: "t6-l5", tier: 2, kw: "macro,record" });
c("@{a-z}", "Play macro", "Replay a recorded macro, e.g. @a; 10@a repeats it ten times. A key that fails (like j on the last line) stops it, so a big count is safe.", MI, { id: "@", lesson: "t6-l5", tier: 2, kw: "macro,replay,run macro" });
c("@@", "Repeat last macro", "Replay the last macro that was played.", MI, { lesson: "t6-l5", tier: 2, kw: "macro again" });
c(":norm {cmds}", "Normal commands on lines", "Run Normal-mode keys on each line of a range, e.g. :%norm A;.", MI, { id: ":norm", mode: "command", tier: 4, kw: "normal command,batch edit" });

// ───────────── LazyVim: general ─────────────
c("<Space>", "Leader key", "In LazyVim the leader is Space. Press it and wait: which-key shows what comes next.", LZ, { ctx: "lazyvim", lesson: "t7-l1", kw: "leader,which-key,menu" });
c("<Space>qq", "Quit all", "LazyVim: quit Neovim (asks about unsaved buffers).", LZ, { ctx: "lazyvim", lesson: "t7-l7", kw: "quit,exit" });
c("<Space>fn", "New file", "LazyVim: create a new empty buffer.", LZ, { ctx: "lazyvim", lesson: "t7-l7", kw: "new file,new buffer" });
c("<Space>l", "Lazy plugin manager", "LazyVim: open lazy.nvim to update or inspect plugins.", LZ, { ctx: "lazyvim", tier: 2, kw: "plugins,update,lazy" });
c("<Space>cm", "Mason", "LazyVim: open Mason to install language servers and tools.", LZ, { ctx: "lazyvim", tier: 3, kw: "lsp install,mason" });
c("<Space>x", "LazyVim extras", "Use :LazyExtras to see and enable optional extras (surround, languages, ...).", LZ, { id: ":LazyExtras", mode: "command", ctx: "lazyvim", tier: 3, kw: "extras,enable plugin" });
c("<Space>sk", "Search keymaps", "LazyVim: fuzzy-search every key mapping. The fastest way to find a forgotten shortcut.", LZ, { ctx: "lazyvim", tier: 1, kw: "find shortcut,keymaps,keybindings,forgot key" });
c("<Space>sh", "Search help", "LazyVim: fuzzy-search Neovim's help pages.", LZ, { ctx: "lazyvim", tier: 2, kw: "help search" });
c("<Space>?", "Buffer keymaps", "LazyVim: show the keymaps available in the current buffer (which-key).", LZ, { ctx: "lazyvim", tier: 2, kw: "local keymaps" });
c("<Space>sn", "Notification history", "LazyVim: show recent notifications/messages.", LZ, { ctx: "lazyvim", tier: 3, kw: "messages,notifications" });
c("<Space>un", "Dismiss notifications", "LazyVim: hide all notification popups.", LZ, { ctx: "lazyvim", tier: 3, kw: "dismiss" });
c("<Space>uC", "Colorscheme picker", "LazyVim: preview and switch colorschemes.", LZ, { ctx: "lazyvim", tier: 3, kw: "theme,colorscheme" });
c("<Space>ul", "Toggle line numbers", "LazyVim: toggle line numbers. <Space>uL toggles relative numbers.", LZ, { ctx: "lazyvim", tier: 3, kw: "numbers toggle" });
c("<Space>uw", "Toggle wrap", "LazyVim: toggle line wrapping.", LZ, { ctx: "lazyvim", tier: 3, kw: "wrap" });
c("<Space>uf", "Toggle auto format", "LazyVim: turn format-on-save on or off.", LZ, { ctx: "lazyvim", tier: 3, kw: "format on save" });
c("<Space>cf", "Format", "LazyVim: format the buffer (or selection).", LZ, { ctx: "lazyvim", tier: 2, kw: "format,prettier" });
c("<Space>ca", "Code action", "LazyVim (LSP): show code actions / quick fixes.", LZ, { ctx: "lazyvim", tier: 2, kw: "quick fix,code action,lsp" });
c("<Space>cr", "Rename symbol", "LazyVim (LSP): rename the symbol under the cursor everywhere.", LZ, { ctx: "lazyvim", tier: 2, kw: "rename variable,refactor" });
c("<Space>cd", "Line diagnostics", "LazyVim: show the diagnostics (errors) for the current line.", LZ, { ctx: "lazyvim", tier: 2, kw: "error message,diagnostic" });
c("gd", "Go to definition", "LazyVim (LSP): jump to where the symbol is defined.", LZ, { ctx: "lazyvim", tier: 1, kw: "definition,jump to function,lsp" });
c("gr", "References", "LazyVim (LSP): list references to the symbol.", LZ, { ctx: "lazyvim", tier: 2, kw: "usages,references,find usages" });
c("gD", "Go to declaration", "LazyVim (LSP): jump to the declaration.", LZ, { ctx: "lazyvim", tier: 3, kw: "declaration" });
c("gI", "Go to implementation", "LazyVim (LSP): jump to the implementation.", LZ, { id: "lsp:gI", ctx: "lazyvim", tier: 3, kw: "implementation" });
c("gy", "Go to type definition", "LazyVim (LSP): jump to the type definition.", LZ, { ctx: "lazyvim", tier: 3, kw: "type definition" });
c("K", "Hover documentation", "LazyVim (LSP): show documentation for the symbol under the cursor.", LZ, { ctx: "lazyvim", tier: 2, kw: "docs,hover,signature" });
c("]d", "Next diagnostic", "LazyVim: jump to the next diagnostic. [d for the previous; ]e/[e errors, ]w/[w warnings.", LZ, { ctx: "lazyvim", tier: 2, kw: "next error,diagnostic" });
c("[d", "Previous diagnostic", "LazyVim: jump to the previous diagnostic.", LZ, { ctx: "lazyvim", tier: 2, kw: "previous error" });
c("<Space>xx", "Diagnostics list", "LazyVim: open the diagnostics list (Trouble).", LZ, { ctx: "lazyvim", tier: 2, kw: "trouble,problems,errors list" });
c("<Space>gg", "Lazygit", "LazyVim: open lazygit (if installed).", LZ, { ctx: "lazyvim", tier: 2, kw: "git,lazygit" });
c("<Space>gb", "Git blame line", "LazyVim: show git blame for the current line.", LZ, { ctx: "lazyvim", tier: 3, kw: "blame" });
c("]h", "Next git hunk", "LazyVim: jump to the next changed hunk. [h for the previous.", LZ, { ctx: "lazyvim", tier: 3, kw: "hunk,git change" });
c("<Space>ft", "Terminal", "LazyVim: open a floating terminal (root dir). <C-/> toggles it.", LZ, { ctx: "lazyvim", tier: 2, kw: "terminal,shell" });
c("<C-/>", "Toggle terminal", "LazyVim: toggle the terminal.", LZ, { ctx: "lazyvim", tier: 2, kw: "terminal toggle" });
c("gc{motion}", "Comment with motion", "Toggle comments over a motion, e.g. gcip (built into Neovim 0.10+).", E, { id: "gc", lesson: "t3-l9", tier: 2, kw: "comment,uncomment" });
c("gcc", "Comment line", "Toggle a comment on the current line. Uses the file type's comment style (// # -- <!-- -->).", E, { lesson: "t3-l9", tier: 2, kw: "comment line,uncomment line,toggle comment" });
c("s{chars}", "Flash jump", "LazyVim: press s, type a few characters, then the label shown to jump anywhere on screen.", M, { id: "flash", ctx: "lazyvim", tier: 2, kw: "jump,flash,easymotion,leap" });
c("]]", "Next reference", "LazyVim: jump to the next reference of the word under the cursor. [[ for the previous.", LZ, { ctx: "lazyvim", tier: 3, kw: "next reference,word" });

// ───────────── LazyVim: explorer ─────────────
c("<Space>e", "Toggle explorer", "LazyVim: open/close the file explorer (root dir).", X, { ctx: "lazyvim", lesson: "t7-l1", kw: "file tree,explorer,sidebar,neo-tree,files" });
c("<Space>E", "Toggle explorer (cwd)", "LazyVim: open the explorer in the current working directory.", X, { ctx: "lazyvim", lesson: "t7-l1", tier: 2, kw: "explorer cwd" });
c("<Space>fe", "Explorer (root dir)", "Same as <Space>e.", X, { ctx: "lazyvim", tier: 2, kw: "explorer" });
c("j", "Explorer: down", "Move down in the explorer.", X, { id: "x:j", mode: "explorer", ctx: "lazyvim", lesson: "t7-l1", kw: "tree move" });
c("k", "Explorer: up", "Move up in the explorer.", X, { id: "x:k", mode: "explorer", ctx: "lazyvim", lesson: "t7-l1", kw: "tree move" });
c("<CR>", "Explorer: open", "Open the file, or open/close the directory.", X, { id: "x:<CR>", mode: "explorer", ctx: "lazyvim", lesson: "t7-l1", kw: "open file,enter" });
c("l", "Explorer: open / expand", "Open the file or expand the directory.", X, { id: "x:l", mode: "explorer", ctx: "lazyvim", lesson: "t7-l1", kw: "expand folder" });
c("h", "Explorer: close directory", "Close the directory (or go to the parent).", X, { id: "x:h", mode: "explorer", ctx: "lazyvim", lesson: "t7-l1", kw: "collapse folder" });
c("<BS>", "Explorer: up one directory", "Make the parent directory the explorer root.", X, { id: "x:<BS>", mode: "explorer", ctx: "lazyvim", lesson: "t7-l1", tier: 2, kw: "parent directory" });
c("Z", "Explorer: close all", "Collapse every directory.", X, { id: "x:Z", mode: "explorer", ctx: "lazyvim", tier: 2, kw: "collapse all" });
c("a", "Explorer: add", "Create a file; end the name with / to create a directory.", X, { id: "x:a", mode: "explorer", ctx: "lazyvim", lesson: "t7-l2", kw: "new file,create file,new folder,mkdir" });
c("d", "Explorer: delete", "Delete the file/directory (or the selected ones), with a confirm prompt.", X, { id: "x:d", mode: "explorer", ctx: "lazyvim", lesson: "t7-l2", kw: "delete file,remove file" });
c("r", "Explorer: rename", "Rename the file under the cursor.", X, { id: "x:r", mode: "explorer", ctx: "lazyvim", lesson: "t7-l2", kw: "rename file" });
c("c", "Explorer: copy", "Copy the file (asks for the new name), or copy selected files here.", X, { id: "x:c", mode: "explorer", ctx: "lazyvim", lesson: "t7-l2", kw: "copy file,duplicate file" });
c("m", "Explorer: move", "Move selected files into the directory under the cursor (with no selection: rename).", X, { id: "x:m", mode: "explorer", ctx: "lazyvim", lesson: "t7-l2", kw: "move file" });
c("y", "Explorer: yank", "Yank (copy) the file path(s) for pasting with p.", X, { id: "x:y", mode: "explorer", ctx: "lazyvim", lesson: "t7-l2", kw: "copy path" });
c("p", "Explorer: paste", "Paste (copy) yanked files into the directory under the cursor.", X, { id: "x:p", mode: "explorer", ctx: "lazyvim", lesson: "t7-l2", kw: "paste file" });
c("<Tab>", "Explorer: select", "Select/deselect files for multi-file actions.", X, { id: "x:<Tab>", mode: "explorer", ctx: "lazyvim", tier: 2, kw: "multi select" });
c("H", "Explorer: toggle hidden", "Show or hide hidden (dot) files.", X, { id: "x:H", mode: "explorer", ctx: "lazyvim", lesson: "t7-l1", tier: 2, kw: "hidden files,dotfiles" });
c("I", "Explorer: toggle ignored", "Show or hide git-ignored files.", X, { id: "x:I", mode: "explorer", ctx: "lazyvim", tier: 3, kw: "gitignore" });
c("u", "Explorer: refresh", "Refresh the tree.", X, { id: "x:u", mode: "explorer", ctx: "lazyvim", tier: 3, kw: "reload tree" });
c("P", "Explorer: preview", "Toggle a preview of the file under the cursor.", X, { id: "x:P", mode: "explorer", ctx: "lazyvim", tier: 3, kw: "preview" });
c("q", "Explorer: close", "Close the explorer (also <Esc>).", X, { id: "x:q", mode: "explorer", ctx: "lazyvim", lesson: "t7-l1", kw: "close tree" });
c("/", "Explorer: filter", "Type to filter the tree.", X, { id: "x:/", mode: "explorer", ctx: "lazyvim", tier: 2, kw: "filter files" });
c("o", "Explorer: open with system", "Open the file with the operating system's default app (reference only).", X, { id: "x:o", mode: "explorer", ctx: "lazyvim", tier: 4, kw: "system open" });

// ───────────── LazyVim: buffers, windows, finding ─────────────
c("<S-h>", "Previous buffer", "LazyVim: switch to the previous buffer (Shift-h). Also [b.", B, { ctx: "lazyvim", lesson: "t7-l4", kw: "previous buffer,prev tab,buffer left" });
c("<S-l>", "Next buffer", "LazyVim: switch to the next buffer (Shift-l). Also ]b.", B, { ctx: "lazyvim", lesson: "t7-l4", kw: "next buffer,next tab,buffer right" });
c("[b", "Previous buffer", "LazyVim: previous buffer.", B, { ctx: "lazyvim", lesson: "t7-l4", kw: "previous buffer" });
c("]b", "Next buffer", "LazyVim: next buffer.", B, { ctx: "lazyvim", lesson: "t7-l4", kw: "next buffer" });
c("<Space>bb", "Other buffer", "LazyVim: switch to the alternate (last used) buffer. Also <Space>`.", B, { ctx: "lazyvim", lesson: "t7-l4", kw: "alternate buffer,last buffer,toggle buffer,back" });
c("<Space>`", "Other buffer", "LazyVim: switch to the alternate buffer.", B, { ctx: "lazyvim", lesson: "t7-l4", tier: 2, kw: "alternate buffer" });
c("<C-^>", "Alternate buffer (Vim)", "Vim's alternate-buffer key. Browsers reserve Ctrl+6, so use <Space>bb here.", B, { kw: "alternate,ctrl 6", tier: 3 });
c("<Space>,", "Buffer picker", "LazyVim: fuzzy-pick an open buffer. Also <Space>fb.", B, { ctx: "lazyvim", lesson: "t7-l4", kw: "switch buffer,list buffers,open buffers" });
c("<Space>fb", "Buffer picker", "LazyVim: fuzzy-pick an open buffer.", B, { ctx: "lazyvim", lesson: "t7-l4", tier: 2, kw: "buffers" });
c("<Space>bd", "Close buffer", "LazyVim: delete (close) the current buffer, keeping the window layout.", B, { ctx: "lazyvim", lesson: "t7-l4", kw: "close buffer,close file,close tab,kill buffer" });
c("<Space>bo", "Close other buffers", "LazyVim: close every buffer except the current one.", B, { ctx: "lazyvim", lesson: "t7-l4", kw: "close others,only buffer" });
c("<Space><Space>", "Find files", "LazyVim: fuzzy-find a file in the project (root dir). Also <Space>ff.", F, { ctx: "lazyvim", lesson: "t7-l6", kw: "find file,open file,fuzzy,ctrl p,go to file" });
c("<Space>ff", "Find files", "LazyVim: fuzzy-find a file (root dir).", F, { ctx: "lazyvim", lesson: "t7-l6", kw: "find file" });
c("<Space>fF", "Find files (cwd)", "LazyVim: find files in the current working directory.", F, { ctx: "lazyvim", tier: 2, kw: "find file cwd" });
c("<Space>fr", "Recent files", "LazyVim: pick from recently opened files.", F, { ctx: "lazyvim", lesson: "t7-l6", kw: "recent,history,last files" });
c("<Space>fc", "Find config file", "LazyVim: find a file in your Neovim config.", F, { ctx: "lazyvim", tier: 3, kw: "config,init.lua" });
c("<Space>/", "Live grep", "LazyVim: search text across the project (root dir). Also <Space>sg.", F, { ctx: "lazyvim", lesson: "t7-l6", kw: "grep,search in files,find text,ripgrep" });
c("<Space>sg", "Grep", "LazyVim: search text across the project.", F, { ctx: "lazyvim", lesson: "t7-l6", tier: 2, kw: "grep" });
c("<Space>sw", "Grep word", "LazyVim: grep for the word under the cursor.", F, { ctx: "lazyvim", tier: 2, kw: "search word in files" });
c("<Space>ss", "Document symbols", "LazyVim: jump to a function/class in the file.", F, { ctx: "lazyvim", tier: 2, kw: "symbols,outline,functions" });
c("<C-j>", "Picker: next item", "In a picker: move down the results (also <Down>).", F, { id: "p:<C-j>", mode: "picker", ctx: "lazyvim", lesson: "t7-l6", kw: "picker down" });
c("<C-k>", "Picker: previous item", "In a picker: move up the results (also <Up>).", F, { id: "p:<C-k>", mode: "picker", ctx: "lazyvim", lesson: "t7-l6", kw: "picker up" });
c("<CR>", "Picker: open", "In a picker: open the selected item.", F, { id: "p:<CR>", mode: "picker", ctx: "lazyvim", lesson: "t7-l6", kw: "picker open" });
c("<C-s>", "Picker: open in split", "In a picker: open the item in a horizontal split.", F, { id: "p:<C-s>", mode: "picker", ctx: "lazyvim", tier: 2, kw: "open split" });
c("<C-v>", "Picker: open in vsplit", "In a picker: open the item in a vertical split.", F, { id: "p:<C-v>", mode: "picker", ctx: "lazyvim", tier: 2, kw: "open vsplit" });
c("<Esc>", "Picker: close", "Close the picker.", F, { id: "p:<Esc>", mode: "picker", ctx: "lazyvim", lesson: "t7-l6", kw: "cancel picker" });
c("<C-h>", "Window left", "LazyVim: move to the window on the left (e.g. from the file to the explorer).", B, { ctx: "lazyvim", lesson: "t7-l3", kw: "focus left,go to explorer,window left" });
c("<C-l>", "Window right", "LazyVim: move to the window on the right (e.g. from the explorer back to the file).", B, { ctx: "lazyvim", lesson: "t7-l3", kw: "focus right,back to file,window right" });
c("<C-j>", "Window below", "LazyVim: move to the window below.", B, { ctx: "lazyvim", lesson: "t7-l5", kw: "window down" });
c("<C-k>", "Window above", "LazyVim: move to the window above.", B, { ctx: "lazyvim", lesson: "t7-l5", kw: "window up" });
c("<Space>-", "Split below", "LazyVim: split the window horizontally (new window below).", B, { ctx: "lazyvim", lesson: "t7-l5", kw: "horizontal split,split window" });
c("<Space>|", "Split right", "LazyVim: split the window vertically (new window on the right).", B, { ctx: "lazyvim", lesson: "t7-l5", kw: "vertical split,vsplit,side by side" });
c("<Space>wd", "Close window", "LazyVim: close the current window.", B, { ctx: "lazyvim", lesson: "t7-l5", kw: "close window,close split" });
c("<Space>wm", "Maximize window", "LazyVim: toggle maximizing (zooming) the current window.", B, { ctx: "lazyvim", tier: 2, kw: "zoom,maximize" });
c("<Space>w", "Window commands", "LazyVim: <Space>w is the same as Ctrl-w (window prefix). Useful because browsers take Ctrl-w.", B, { ctx: "lazyvim", lesson: "t7-l5", kw: "window prefix,ctrl w" });
c("<C-Up>", "Resize window", "LazyVim: Ctrl+arrow keys resize windows.", B, { ctx: "lazyvim", tier: 3, kw: "resize,bigger window" });
c("<Space><Tab><Tab>", "New tab page", "LazyVim: open a new tab page (layouts of windows).", B, { ctx: "lazyvim", tier: 4, kw: "tab page" });
c("<C-w>s", "Split (Vim)", "Vim: split horizontally. In the browser use <Space>- (Ctrl-w closes the tab).", B, { tier: 3, kw: "split" });
c("<C-w>v", "Vertical split (Vim)", "Vim: split vertically. In the browser use <Space>|.", B, { tier: 3, kw: "vsplit" });
c("<C-w>w", "Next window (Vim)", "Vim: cycle to the next window.", B, { tier: 3, kw: "cycle windows" });
c("<C-w>q", "Close window (Vim)", "Vim: close the window. In the browser use <Space>wd.", B, { tier: 3, kw: "close window" });
c("<C-w>o", "Only this window (Vim)", "Vim: close all other windows.", B, { tier: 3, kw: "only window" });
c("<C-w>=", "Equalize windows (Vim)", "Vim: make all windows the same size.", B, { tier: 4, kw: "equal size" });
c(":sp", "Split (ex)", "Split the window horizontally (:vsp for vertical).", B, { id: ":sp", mode: "command", tier: 3, kw: "split" });
c(":bd", "Delete buffer (ex)", "Close the current buffer.", B, { id: ":bd", mode: "command", tier: 3, kw: "close buffer" });
c(":ls", "List buffers", "List open buffers.", B, { id: ":ls", mode: "command", tier: 3, kw: "buffers list" });
c(":bn", "Next buffer (ex)", "Go to the next buffer (:bp previous).", B, { id: ":bn", mode: "command", tier: 3, kw: "next buffer" });

export const COMMANDS: Command[] = list;

export const CATEGORY_LABELS: Record<CommandCategory, string> = {
  movement: "Movement", editing: "Editing", visual: "Visual", "text-objects": "Text objects", search: "Search & replace",
  "buffers-windows": "Buffers & windows", lazyvim: "LazyVim", explorer: "Explorer", files: "Files & finding", misc: "Misc",
};

export function commandById(id: string): Command | undefined {
  return byId.get(id);
}

const byId = new Map(list.map((c) => [c.id, c]));

/** Dev-mode registry validation (spec §5): unique ids, valid categories, lessonId exists. */
export function validateCommands(lessonIds: Set<string>): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  const cats = new Set(Object.keys(CATEGORY_LABELS));
  for (const c of list) {
    if (seen.has(c.id)) errors.push(`duplicate command id: ${c.id}`);
    seen.add(c.id);
    if (!cats.has(c.category)) errors.push(`${c.id}: invalid category ${c.category}`);
    if (c.lessonId && !lessonIds.has(c.lessonId)) errors.push(`${c.id}: unknown lessonId ${c.lessonId}`);
    if (!c.name || !c.description) errors.push(`${c.id}: missing name/description`);
  }
  return errors;
}
