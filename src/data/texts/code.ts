// Code typing passages (spec §8.1a, §19). All original examples. Presets are derived from the
// content (brackets, operators, strings, ...) so each line can serve several presets.

import type { CodeLang, CodePreset, CodeText } from "../../types";

const js = String.raw`const user = await getUserById(req.params.id);
if (!user?.isActive) return res.status(404).json({ error: "not found" });
export const MAX_RETRY_COUNT = 5;
const total = items.reduce((sum, item) => sum + item.price * item.qty, 0);
const [first, ...rest] = list.filter((x) => x !== null);
const config = { port: 8080, host: "localhost", debug: false };
element.addEventListener("click", (event) => handleClick(event.target));
const name = user.profile?.displayName ?? "Anonymous";
for (let i = 0; i < rows.length; i++) grid[i] = new Array(cols).fill(0);
const greeting = ${"`"}Hello, ${"${"}user.firstName}! You have ${"${"}count} new messages.${"`"};
fetch(${"`"}/api/users/${"${"}id}${"`"}).then((res) => res.json()).then(render);
const isValid = /^[a-z0-9_-]{3,16}$/i.test(username);
module.exports = { parseArgs, formatDate, slugify };
setTimeout(() => controller.abort(), 5000);
const sorted = [...scores].sort((a, b) => b.points - a.points).slice(0, 10);
throw new TypeError(${"`"}Expected a string, got ${"${"}typeof value}${"`"});
const { data, error } = await supabase.from("posts").select("*").eq("id", postId);
count += step; offset -= pageSize; ratio *= 2; remaining /= 3; index %= len;
if (a === b && c !== d || e <= f && g >= h) flags |= 0x01;
const unique = Array.from(new Set(tags.map((t) => t.toLowerCase())));
localStorage.setItem("vimtype:settings", JSON.stringify(settings));
const debounced = debounce(() => search(query.trim()), 250);
const path = require("node:path").join(__dirname, "..", "dist", "index.html");
app.get("/health", (_req, res) => res.send({ ok: true, uptime: process.uptime() }));
console.log("line 1\nline 2\t\"quoted\" and \\backslash");
const matrix = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export default function useLocalStorage(key, initialValue) {`;

const ts = String.raw`interface UserProfileCard { id: number; name: string; email?: string }
type Result<T, E = Error> = { ok: true; value: T } | { ok: false; error: E };
export async function loadConfig(path: string): Promise<Config> {
const cache = new Map<string, Promise<Response>>();
function assertNever(x: never): never { throw new Error("unexpected: " + x); }
export type Handler = (req: Request, ctx: Context) => Promise<Response>;
const keys = Object.keys(record) as Array<keyof typeof record>;
private readonly retryDelayMs: number = 1_000;
export const enum Direction { Up = "UP", Down = "DOWN" }
let timer: ReturnType<typeof setTimeout> | null = null;
const byId: Record<string, User> = Object.fromEntries(users.map((u) => [u.id, u]));
function isString(value: unknown): value is string { return typeof value === "string"; }
export class TaskQueue<T extends { id: string }> implements Iterable<T> {
const opts: Partial<Options> = { ...DEFAULT_OPTIONS, ...overrides };
declare global { interface Window { __APP_STATE__: AppState } }
const el = document.querySelector<HTMLInputElement>("#search-input")!;
type DeepReadonly<T> = { readonly [K in keyof T]: DeepReadonly<T[K]> };
export const routes = [{ path: "/", component: Home }, { path: "/about", component: About }] as const;
const sum = (nums: readonly number[]): number => nums.reduce((a, b) => a + b, 0);
import type { Settings, Theme } from "./types";
export const isDefined = <T,>(v: T | undefined): v is T => v !== undefined;
const result = await Promise.allSettled(urls.map((u) => fetch(u)));
public constructor(private readonly http: HttpClient, private store: Store<AppState>) {}
export abstract class Shape { abstract area(): number; }
const entries = Object.entries(scores).filter(([, v]) => v >= 90);`;

const python = String.raw`def get_user_by_id(user_id: int) -> dict | None:
    return {k: v for k, v in data.items() if v is not None}
squares = [x ** 2 for x in range(10) if x % 2 == 0]
with open("config.yaml", "r", encoding="utf-8") as f:
if __name__ == "__main__":
    print(f"Processed {count} files in {elapsed:.2f}s")
class UserProfile(BaseModel):
    def __init__(self, name: str, age: int = 0) -> None:
MAX_RETRY_COUNT = 3
result = sorted(users, key=lambda u: (u.last_name, u.first_name))
except (ValueError, KeyError) as exc:
    raise RuntimeError("could not parse the input") from exc
is_valid_token = bool(re.match(r"^[A-Za-z0-9_-]{20,}$", token))
parser.add_argument("--verbose", "-v", action="store_true", help="more output")
counts: dict[str, int] = defaultdict(int)
total += item["price"] * item.get("quantity", 1)
async def fetch_json(session, url: str) -> dict:
    return await asyncio.gather(*(fetch(u) for u in urls))
@dataclass(frozen=True)
logger.info("user %s logged in from %s", user.id, request.remote_addr)
path = Path.home() / ".config" / "nvim" / "init.lua"
first, *middle, last = values
assert len(stack) > 0, "stack is empty"
print("a\tb\nc", end="", file=sys.stderr)
os.environ.get("DATABASE_URL", "sqlite:///local.db")`;

const lua = String.raw`vim.opt.relativenumber = true
vim.keymap.set("n", "<leader>w", "<cmd>w<cr>", { desc = "Save file" })
local function map(mode, lhs, rhs, opts)
  opts = vim.tbl_extend("force", { silent = true }, opts or {})
return {
  { "folke/tokyonight.nvim", lazy = false, priority = 1000 },
  opts = { style = "night", transparent = true },
local ok, telescope = pcall(require, "telescope")
if not ok then return end
for i, item in ipairs(items) do print(i, item.name) end
for key, value in pairs(config) do vim.g[key] = value end
vim.api.nvim_create_autocmd("BufWritePre", { pattern = "*.lua", callback = format })
local M = {}
function M.setup(opts) M.config = vim.tbl_deep_extend("force", defaults, opts or {}) end
vim.o.shiftwidth = 2; vim.o.tabstop = 2; vim.o.expandtab = true
local lines = vim.api.nvim_buf_get_lines(0, 0, -1, false)
vim.notify("Loaded " .. #plugins .. " plugins", vim.log.levels.INFO)
local root = vim.fs.root(0, { ".git", "package.json" }) or vim.uv.cwd()
keys = { { "<leader>ff", "<cmd>Telescope find_files<cr>", desc = "Find files" } },
if count ~= nil and count > 0 then return count * 2 end
local str = string.format("%s:%d", name, line_number)
vim.cmd([[colorscheme habamax]])
dependencies = { "nvim-lua/plenary.nvim", "nvim-tree/nvim-web-devicons" },
local is_windows = vim.fn.has("win32") == 1
event = { "BufReadPost", "BufNewFile" },`;

const bash = String.raw`git commit -m "fix: handle empty input in parser"
ls -la ~/.config/nvim/lua/plugins
export PATH="$HOME/.local/bin:$PATH"
grep -rn "TODO" ./src --include="*.ts" | wc -l
find . -name "*.log" -mtime +7 -delete
curl -s https://api.example.com/v1/users | jq '.[] | .name'
for f in *.png; do convert "$f" "${"${"}f%.png}.webp"; done
if [ -z "$1" ]; then echo "usage: $0 <file>" >&2; exit 1; fi
tar -czvf backup-$(date +%Y-%m-%d).tar.gz ./data
ssh -i ~/.ssh/id_ed25519 deploy@10.0.0.5 'sudo systemctl restart app'
git log --oneline --graph --all | head -n 20
chmod +x ./scripts/build.sh && ./scripts/build.sh --release
docker run --rm -p 8080:80 -v "$(pwd)":/usr/share/nginx/html nginx:alpine
cat access.log | awk '{print $1}' | sort | uniq -c | sort -rn | head
npm install --save-dev typescript esbuild @types/node
while read -r line; do echo "> $line"; done < input.txt
sed -i 's/localhost/127.0.0.1/g' config/*.conf
nvim +"Lazy sync" +qa
alias gs='git status -sb'
mkdir -p ~/projects/{web,cli,notes} && cd ~/projects
python3 -m http.server 8000 -d ./dist
echo "$((count + 1))" > counter.txt
git rebase -i HEAD~3
kill -9 $(lsof -t -i:3000) 2>/dev/null || true
rsync -avz --exclude=node_modules ./ user@host:/srv/app/`;

const csharp = String.raw`public async Task<IActionResult> GetUser(int id)
var user = await _context.Users.FirstOrDefaultAsync(u => u.Id == id);
if (user is null) return NotFound(new { message = "User not found" });
public record Point(double X, double Y);
private readonly ILogger<UserService> _logger;
public string FullName => $"{FirstName} {LastName}";
var adults = people.Where(p => p.Age >= 18).OrderBy(p => p.Name).ToList();
Console.WriteLine($"Total: {total:C2}, items: {items.Count}");
public interface IRepository<T> where T : class { Task<T?> FindAsync(int id); }
using var stream = File.OpenRead(@"C:\data\input.csv");
catch (HttpRequestException ex) when (ex.StatusCode == HttpStatusCode.NotFound)
public const int MaxRetryCount = 3;
services.AddScoped<IUserService, UserService>();
var dict = new Dictionary<string, List<int>> { ["a"] = new() { 1, 2 } };
[HttpPost("api/orders/{id:int}")]
public static int Clamp(int value, int min, int max) => Math.Min(Math.Max(value, min), max);
string? name = input?.Trim() ?? string.Empty;
foreach (var (key, value) in settings) Console.WriteLine($"{key}={value}");
protected override void OnModelCreating(ModelBuilder builder) { }
var json = JsonSerializer.Serialize(order, new JsonSerializerOptions { WriteIndented = true });
public sealed class Order { public required string Id { get; init; } }
var grouped = orders.GroupBy(o => o.CustomerId).Select(g => new { g.Key, Total = g.Sum(o => o.Amount) });
if (!int.TryParse(input, out var number)) throw new ArgumentException(nameof(input));
await foreach (var line in ReadLinesAsync(path, cancellationToken)) Process(line);
public enum LogLevel { Trace, Debug, Info, Warning, Error }`;

const java = String.raw`public class UserService implements AutoCloseable {
private final Map<String, List<Order>> ordersByUser = new HashMap<>();
public static void main(String[] args) throws IOException {
List<String> names = users.stream().map(User::getName).sorted().toList();
Optional<User> user = repository.findById(id).filter(u -> u.isActive());
System.out.printf("Total: %d items, %.2f EUR%n", count, total);
if (input == null || input.isBlank()) throw new IllegalArgumentException("input is required");
for (int i = 0; i < items.size(); i++) { sum += items.get(i).getPrice(); }
@Override public boolean equals(Object o) { return o instanceof Point p && p.x == x && p.y == y; }
public record Point(int x, int y) {}
private static final int MAX_RETRY_COUNT = 3;
try (var reader = Files.newBufferedReader(Path.of("config.txt"))) { return reader.readLine(); }
catch (IOException | InterruptedException e) { log.error("failed: {}", e.getMessage()); }
Map<String, Long> counts = words.stream().collect(Collectors.groupingBy(w -> w, Collectors.counting()));
String label = switch (status) { case ACTIVE -> "on"; case PAUSED -> "wait"; default -> "off"; };
public <T extends Comparable<T>> T max(List<T> values) { return Collections.max(values); }
int[] squares = IntStream.rangeClosed(1, 10).map(n -> n * n).toArray();
var executor = Executors.newFixedThreadPool(4);
CompletableFuture.supplyAsync(() -> fetch(url)).thenApply(String::trim).join();
@GetMapping("/users/{id}") public ResponseEntity<UserDto> getUser(@PathVariable Long id) {
assertEquals(42, calculator.add(40, 2), "add should sum two numbers");
StringBuilder sb = new StringBuilder(); sb.append(name).append(':').append(age);
if (!(obj instanceof String s)) return false;
protected abstract void handle(Request request, Response response);
char c = text.charAt(index); boolean isDigit = Character.isDigit(c);
enum Direction { NORTH, EAST, SOUTH, WEST }
logger.info("User {} logged in from {}", user.getId(), request.getRemoteAddr());`;

const json = String.raw`{ "name": "vimtype", "version": "0.1.0", "private": true }
"scripts": { "dev": "node scripts/build.mjs --watch", "test": "node --test" },
{ "compilerOptions": { "strict": true, "target": "ES2022", "module": "ESNext" } }
"dependencies": { "react": "^18.2.0", "react-dom": "^18.2.0" },
[{ "id": 1, "title": "Buy milk", "done": false }, { "id": 2, "title": "Ship it", "done": true }]
{ "editor.fontSize": 14, "editor.tabSize": 2, "files.trimTrailingWhitespace": true }
"exclude": ["node_modules", "dist", "**/*.test.ts"],
{ "error": { "code": 404, "message": "Resource not found", "details": null } }
"coordinates": [52.3676, 4.9041], "zoom": 12.5,
{ "users": [{ "name": "Ada", "roles": ["admin", "dev"] }] }
"$schema": "https://json.schemastore.org/package.json",
{ "env": { "NODE_ENV": "production", "PORT": "8080" } }
"paths": { "@/*": ["./src/*"], "~utils": ["./src/utils/index.ts"] },
{ "a": 1, "b": [true, false, null], "c": { "d": "e\nf" } }
"lsp": { "lua_ls": { "settings": { "Lua": { "diagnostics": { "globals": ["vim"] } } } } }
{ "colors": { "bg": "#1a1b26", "fg": "#c0caf5", "accent": "#7aa2f7" } }
"keywords": ["vim", "typing", "neovim", "lazyvim"],
{ "id": "t5-l2-04", "par": 9, "solutions": ["ci\"world<Esc>"] }
"engines": { "node": ">=22" },
{ "level": "warn", "ts": 1718000000, "msg": "slow query", "ms": 812 }
"files.exclude": { "**/.git": true, "**/node_modules": true },`;

const html = String.raw`<!DOCTYPE html>
<html lang="en">
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/css/app.css">
<button type="submit" class="btn btn-primary" disabled>Save changes</button>
<input id="email" type="email" name="email" placeholder="you@example.com" required>
<a href="https://example.com/docs" target="_blank" rel="noopener">Read the docs</a>
<img src="./img/logo.svg" alt="Company logo" width="120" height="40">
<ul class="nav-list"><li><a href="#/">Home</a></li><li><a href="#/about">About</a></li></ul>
<script type="module" src="./main.js"></script>
<label for="theme-select">Theme</label>
<select id="theme-select"><option value="dark" selected>Dark</option></select>
<div class="card" data-id="42" aria-label="User card"></div>
<table><thead><tr><th>Name</th><th>Score</th></tr></thead></table>
<form action="/api/login" method="post" autocomplete="off">
<textarea rows="4" cols="40" maxlength="500"></textarea>
<p>Press <kbd>Ctrl</kbd> + <kbd>S</kbd> to save.</p>
<nav aria-label="Main"><a href="#/lessons" class="active">Lessons</a></nav>
<video controls muted loop playsinline poster="poster.jpg"></video>
<section id="results" role="region" aria-live="polite"></section>
<input type="range" min="0" max="100" step="5" value="50">
<details><summary>Show hints</summary><p>Try <code>ciw</code>.</p></details>
<meta property="og:title" content="VimType">`;

const css = String.raw`:root { --bg: #1e1e2e; --text: #cdd6f4; --accent: #89b4fa; }
.btn-primary:hover:not(:disabled) { background-color: var(--accent); }
@media (max-width: 768px) { .sidebar { display: none; } }
body { margin: 0; font-family: system-ui, -apple-system, sans-serif; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 1rem; }
a[href^="https://"]::after { content: " \2197"; }
.card > .title + .subtitle { margin-top: calc(var(--space) * 0.5); }
@keyframes fade-in { from { opacity: 0; } to { opacity: 1; } }
input:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
html { box-sizing: border-box; } *, *::before, *::after { box-sizing: inherit; }
.modal { position: fixed; inset: 0; z-index: 100; backdrop-filter: blur(4px); }
@media (prefers-reduced-motion: reduce) { * { animation: none !important; } }
.list li:nth-child(2n + 1) { background: rgb(0 0 0 / 0.04); }
.flex-center { display: flex; align-items: center; justify-content: center; }
font: 600 1.125rem/1.4 "JetBrains Mono", ui-monospace, monospace;
.keycap { padding: 0.1em 0.45em; border: 1px solid var(--border); border-radius: 4px; }
::selection { background: var(--selection); color: inherit; }
.toast { transform: translateY(-100%); transition: transform 150ms ease-out; }
@supports (display: grid) { .layout { display: grid; } }
.editor .line.cursor-line { background: color-mix(in srgb, var(--accent) 8%, transparent); }`;

const sql = String.raw`SELECT id, name, email FROM users WHERE is_active = TRUE ORDER BY created_at DESC;
INSERT INTO orders (user_id, total, status) VALUES (42, 99.95, 'pending');
UPDATE products SET price = price * 1.1 WHERE category_id IN (3, 5, 8);
DELETE FROM sessions WHERE expires_at < NOW() - INTERVAL '7 days';
SELECT u.name, COUNT(o.id) AS order_count FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY u.name;
CREATE TABLE tags (id SERIAL PRIMARY KEY, label VARCHAR(50) NOT NULL UNIQUE);
ALTER TABLE users ADD COLUMN last_login_at TIMESTAMP NULL;
SELECT * FROM posts WHERE title ILIKE '%neovim%' LIMIT 20 OFFSET 40;
WITH recent AS (SELECT * FROM events WHERE ts > now() - interval '1 hour') SELECT count(*) FROM recent;
CREATE INDEX idx_orders_user_id ON orders (user_id);
SELECT COALESCE(nickname, first_name) AS display_name FROM members;
SELECT category, AVG(price)::numeric(10, 2) FROM products GROUP BY category HAVING AVG(price) > 20;
BEGIN; UPDATE accounts SET balance = balance - 100 WHERE id = 1; COMMIT;
SELECT name FROM employees WHERE salary BETWEEN 40000 AND 60000 AND dept <> 'HR';
DROP TABLE IF EXISTS tmp_import;
SELECT DISTINCT country FROM customers WHERE country IS NOT NULL;
SELECT id FROM users WHERE email = $1 AND deleted_at IS NULL;
SELECT date_trunc('day', created_at) AS day, count(*) FROM signups GROUP BY 1 ORDER BY 1;
UPDATE users SET name = TRIM(name) WHERE name <> TRIM(name);
SELECT p.title FROM posts p WHERE EXISTS (SELECT 1 FROM comments c WHERE c.post_id = p.id);
CREATE VIEW active_users AS SELECT * FROM users WHERE last_login_at > now() - interval '30 days';`;

const markdown = String.raw`# Getting started
## Installation
- [x] Install Neovim 0.10 or newer
- [ ] Back up your \`~/.config/nvim\` folder
Run \`npm run dev\` and open [localhost:8000](http://localhost:8000).
> **Note:** LazyVim uses \`<Space>\` as the leader key.
| Key | Action |
| \`ciw\` | Change inner word |
1. Clone the repo: \`git clone https://github.com/you/dotfiles.git\`
**Bold**, *italic*, ~~strikethrough~~ and \`inline code\`.
![Screenshot](./docs/screenshot.png "Main screen")
Use \`:w\` to save and \`:q\` to quit; \`:wq\` does both.
### Keymaps (*default*)
---
Press <kbd>Esc</kbd> to return to Normal mode.
- **Normal mode**: keys are commands
\`\`\`bash
[![Build](https://img.shields.io/badge/build-passing-green)](./ci.yml)
Footnote reference[^1] and an HTML comment <!-- todo -->
#### Step 2: open the explorer with \`<Space>e\``;

/** Multi-line snippets: indentation is inserted automatically in the test. */
const snippets: [CodeLang, string][] = [
  ["js", "function add(a, b) {\n  return a + b;\n}"],
  ["js", "for (const item of items) {\n  if (item.done) continue;\n  render(item);\n}"],
  ["js", "const user = {\n  name: \"Ada\",\n  langs: [\"js\", \"lua\"],\n};"],
  ["js", "try {\n  await save(doc);\n} catch (err) {\n  console.error(err.message);\n}"],
  ["ts", "export function clamp(n: number, lo: number, hi: number): number {\n  return Math.min(Math.max(n, lo), hi);\n}"],
  ["ts", "interface Task {\n  id: string;\n  done: boolean;\n}"],
  ["ts", "switch (mode) {\n  case \"insert\":\n    return \"INSERT\";\n  default:\n    return \"NORMAL\";\n}"],
  ["python", "def greet(name):\n    if not name:\n        return \"Hello!\"\n    return f\"Hello, {name}!\""],
  ["python", "for i in range(3):\n    print(i)\nelse:\n    print(\"done\")"],
  ["python", "class Stack:\n    def __init__(self):\n        self.items = []"],
  ["lua", "return {\n  \"folke/flash.nvim\",\n  event = \"VeryLazy\",\n  opts = {},\n}"],
  ["lua", "local function greet(name)\n  if name == nil then\n    return \"hi\"\n  end\n  return \"hi \" .. name\nend"],
  ["lua", "vim.api.nvim_create_autocmd(\"TextYankPost\", {\n  callback = function()\n    vim.highlight.on_yank()\n  end,\n})"],
  ["bash", "if [ -f .env ]; then\n  source .env\nfi"],
  ["bash", "for dir in */; do\n  echo \"$dir\"\ndone"],
  ["csharp", "public class Counter\n{\n    public int Value { get; private set; }\n}"],
  ["json", "{\n  \"name\": \"demo\",\n  \"private\": true\n}"],
  ["html", "<ul>\n  <li>One</li>\n  <li>Two</li>\n</ul>"],
  ["css", ".button {\n  padding: 0.5rem 1rem;\n  border-radius: 4px;\n}"],
  ["sql", "SELECT name, email\nFROM users\nWHERE active = TRUE\nORDER BY name;"],
  ["js", "const counts = {};\nfor (const word of words) {\n  counts[word] = (counts[word] ?? 0) + 1;\n}"],
  ["js", "export async function getJson(url) {\n  const res = await fetch(url);\n  if (!res.ok) throw new Error(res.statusText);\n  return res.json();\n}"],
  ["js", "button.addEventListener(\"click\", () => {\n  count++;\n  label.textContent = `Clicked ${count} times`;\n});"],
  ["js", "const debounce = (fn, ms) => {\n  let t;\n  return (...args) => {\n    clearTimeout(t);\n    t = setTimeout(() => fn(...args), ms);\n  };\n};"],
  ["ts", "type Point = {\n  x: number;\n  y: number;\n};"],
  ["ts", "export class Timer {\n  private start = performance.now();\n  elapsed(): number {\n    return performance.now() - this.start;\n  }\n}"],
  ["ts", "const enumValues = <T extends object>(e: T) =>\n  Object.values(e).filter((v) => typeof v === \"number\");"],
  ["python", "with open(path) as f:\n    for line in f:\n        if line.strip():\n            print(line.rstrip())"],
  ["python", "def fib(n: int) -> int:\n    a, b = 0, 1\n    for _ in range(n):\n        a, b = b, a + b\n    return a"],
  ["python", "try:\n    value = int(raw)\nexcept ValueError:\n    value = 0"],
  ["python", "@app.route(\"/users/<int:user_id>\")\ndef show_user(user_id):\n    return jsonify(get_user(user_id))"],
  ["lua", "local opts = {\n  noremap = true,\n  silent = true,\n}"],
  ["lua", "return {\n  \"nvim-treesitter/nvim-treesitter\",\n  opts = {\n    ensure_installed = { \"lua\", \"vim\", \"bash\" },\n  },\n}"],
  ["lua", "vim.keymap.set(\"n\", \"<leader>tt\", function()\n  vim.o.wrap = not vim.o.wrap\nend, { desc = \"Toggle wrap\" })"],
  ["lua", "for _, name in ipairs({ \"a\", \"b\" }) do\n  print(name)\nend"],
  ["bash", "#!/usr/bin/env bash\nset -euo pipefail\nmain() {\n  echo \"starting\"\n}\nmain \"$@\""],
  ["bash", "case \"$1\" in\n  start) run ;;\n  stop) halt ;;\n  *) echo \"unknown\" ;;\nesac"],
  ["csharp", "foreach (var item in items)\n{\n    if (item.IsValid)\n    {\n        Save(item);\n    }\n}"],
  ["csharp", "public static int Add(int a, int b)\n{\n    return a + b;\n}"],
  ["java", "public class Counter {\n    private int value;\n\n    public int increment() {\n        return ++value;\n    }\n}"],
  ["java", "for (String name : names) {\n    if (name.startsWith(\"A\")) {\n        System.out.println(name);\n    }\n}"],
  ["java", "try {\n    Files.writeString(path, content);\n} catch (IOException e) {\n    throw new UncheckedIOException(e);\n}"],
  ["java", "public interface Repository<T, ID> {\n    Optional<T> findById(ID id);\n    List<T> findAll();\n    void save(T entity);\n}"],
  ["java", "List<Integer> evens = numbers.stream()\n    .filter(n -> n % 2 == 0)\n    .map(n -> n * 2)\n    .toList();"],
  ["json", "{\n  \"extends\": \"./tsconfig.base.json\",\n  \"include\": [\"src\"]\n}"],
  ["html", "<form>\n  <label for=\"q\">Search</label>\n  <input id=\"q\" type=\"search\">\n</form>"],
  ["css", "@media (max-width: 600px) {\n  .nav {\n    flex-direction: column;\n  }\n}"],
  ["css", ":root {\n  --bg: #111;\n  --fg: #eee;\n}"],
  ["sql", "CREATE TABLE notes (\n  id INTEGER PRIMARY KEY,\n  body TEXT NOT NULL\n);"],
  ["markdown", "## Usage\n\n- Run `npm install`\n- Run `npm run dev`"],
];

const BRACKETS = /[()[\]{}<>]/g;
const OPS = /=>|->|::|===|!==|<=|>=|&&|\|\||\?\?|\?\.|\+\+|--|\+=|-=|\*=|\/=|%=|~=|\.\./;
const QUOTES = /["'`]/;
const NAMING = /[a-z][A-Z]|[a-z]_[a-z]|[A-Z]{2,}_[A-Z]|[a-z]-[a-z]{2}/;
const PUNCT = /[;:,.]/g;

function classify(lang: CodeLang, text: string): CodePreset[] {
  const p: CodePreset[] = ["mixed"];
  if ((text.match(BRACKETS)?.length ?? 0) >= 4) p.push("brackets");
  if (OPS.test(text)) p.push("operators");
  if ((text.match(PUNCT)?.length ?? 0) >= 3) p.push("punctuation");
  if (QUOTES.test(text)) p.push("strings");
  if (NAMING.test(text)) p.push("naming");
  if (lang === "bash" || /~\/|\.\/|\$HOME/.test(text)) p.push("shell");
  if (lang === "html" || lang === "css" || lang === "json" || lang === "sql" || lang === "markdown") p.push("markup");
  return p;
}

const raw: [CodeLang, string][] = [
  ...js.split("\n").map((t) => ["js", t] as [CodeLang, string]),
  ...ts.split("\n").map((t) => ["ts", t] as [CodeLang, string]),
  ...python.split("\n").map((t) => ["python", t.trimStart()] as [CodeLang, string]),
  ...lua.split("\n").map((t) => ["lua", t.trimStart()] as [CodeLang, string]),
  ...bash.split("\n").map((t) => ["bash", t] as [CodeLang, string]),
  ...csharp.split("\n").map((t) => ["csharp", t] as [CodeLang, string]),
  ...java.split("\n").map((t) => ["java", t] as [CodeLang, string]),
  ...json.split("\n").map((t) => ["json", t] as [CodeLang, string]),
  ...html.split("\n").map((t) => ["html", t] as [CodeLang, string]),
  ...css.split("\n").map((t) => ["css", t] as [CodeLang, string]),
  ...sql.split("\n").map((t) => ["sql", t] as [CodeLang, string]),
  ...markdown.split("\n").map((t) => ["markdown", t.replace(/\\`/g, "`")] as [CodeLang, string]),
];

export const CODE_LINES: CodeText[] = raw.filter(([, t]) => t.trim()).map(([lang, text]) => ({ lang, text, presets: classify(lang, text) }));

export const CODE_SNIPPETS: CodeText[] = snippets.map(([lang, text]) => ({ lang, text, presets: [...classify(lang, text), "snippets"] }));

export const LANG_LABELS: Record<CodeLang, string> = {
  js: "JavaScript", ts: "TypeScript", python: "Python", lua: "Lua", bash: "Bash", csharp: "C#", java: "Java",
  json: "JSON", html: "HTML", css: "CSS", sql: "SQL", markdown: "Markdown",
};

export const PRESET_LABELS: Record<CodePreset, string> = {
  mixed: "Mixed", brackets: "Brackets & braces", operators: "Operators", punctuation: "Punctuation",
  strings: "Quotes & strings", naming: "Naming styles", shell: "Shell & paths", markup: "Markup & data", snippets: "Full snippets",
};
