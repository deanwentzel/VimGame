// Sample projects for the LazyVim workspace (spec §9, §19). Paths ending in "/" are empty dirs.

import type { FsDir, WorkspaceDef } from "../types";

function tree(files: Record<string, string>): FsDir {
  const root: FsDir = { type: "dir", children: {} };
  for (const [path, content] of Object.entries(files)) {
    const parts = path.split("/");
    const isDir = path.endsWith("/");
    if (isDir) parts.pop();
    let d = root;
    parts.forEach((p, i) => {
      const last = i === parts.length - 1;
      if (last && !isDir) { d.children[p] = { type: "file", content }; return; }
      let next = d.children[p];
      if (!next || next.type !== "dir") { next = { type: "dir", children: {} }; d.children[p] = next; }
      d = next;
    });
  }
  return root;
}

const webApp = tree({
  "README.md": "# todo-web\n\nA tiny to-do app.\n\n## Run\n\nnpm install\nnpm run dev\n",
  "package.json": "{\n  \"name\": \"todo-web\",\n  \"version\": \"1.0.0\",\n  \"scripts\": {\n    \"dev\": \"vite\"\n  }\n}\n",
  ".gitignore": "node_modules\ndist\n.env\n",
  ".env": "API_URL=http://localhost:3000\n",
  "index.html": "<!DOCTYPE html>\n<html lang=\"en\">\n  <body>\n    <div id=\"app\"></div>\n    <script type=\"module\" src=\"/src/app.js\"></script>\n  </body>\n</html>\n",
  "src/app.js": "import { render } from \"./render.js\";\nimport { loadTodos } from \"./store.js\";\n\nconst todos = loadTodos();\nrender(document.getElementById(\"app\"), todos);\n",
  "src/render.js": "import { formatDate } from \"./utils/format.js\";\n\nexport function render(root, todos) {\n  root.innerHTML = todos\n    .map((t) => `<li>${t.title} (${formatDate(t.due)})</li>`)\n    .join(\"\");\n}\n",
  "src/store.js": "const KEY = \"todos\";\n\nexport function loadTodos() {\n  return JSON.parse(localStorage.getItem(KEY) ?? \"[]\");\n}\n\nexport function saveTodos(todos) {\n  localStorage.setItem(KEY, JSON.stringify(todos));\n}\n",
  "src/utils/format.js": "export function formatDate(d) {\n  return new Date(d).toLocaleDateString();\n}\n",
  "src/utils/slugify.js": "export const slugify = (s) => s.toLowerCase().replace(/\\s+/g, \"-\");\n",
  "src/components/Button.js": "export function Button(label, onClick) {\n  const b = document.createElement(\"button\");\n  b.textContent = label;\n  b.onclick = onClick;\n  return b;\n}\n",
  "src/styles/main.css": "body {\n  font-family: system-ui;\n  margin: 2rem;\n}\n",
  "tests/store.test.js": "import { loadTodos } from \"../src/store.js\";\n\ntest(\"empty\", () => {\n  expect(loadTodos()).toEqual([]);\n});\n",
});

const nvimConfig = tree({
  "init.lua": "-- bootstrap lazy.nvim, LazyVim and your plugins\nrequire(\"config.lazy\")\n",
  "lazy-lock.json": "{\n  \"LazyVim\": { \"branch\": \"main\", \"commit\": \"0000000\" }\n}\n",
  "stylua.toml": "indent_type = \"Spaces\"\nindent_width = 2\ncolumn_width = 120\n",
  ".neoconf.json": "{\n  \"neodev\": { \"library\": { \"enabled\": true } }\n}\n",
  "lua/config/lazy.lua": "require(\"lazy\").setup({\n  spec = {\n    { \"LazyVim/LazyVim\", import = \"lazyvim.plugins\" },\n    { import = \"plugins\" },\n  },\n  checker = { enabled = true },\n})\n",
  "lua/config/options.lua": "-- Options are automatically loaded before lazy.nvim startup\nlocal opt = vim.opt\n\nopt.relativenumber = true\nopt.wrap = false\nopt.scrolloff = 8\n",
  "lua/config/keymaps.lua": "-- Keymaps are automatically loaded on the VeryLazy event\nlocal map = vim.keymap.set\n\nmap(\"n\", \"<leader>w\", \"<cmd>w<cr>\", { desc = \"Save\" })\nmap(\"i\", \"jk\", \"<esc>\", { desc = \"Escape\" })\n",
  "lua/config/autocmds.lua": "-- Autocmds are automatically loaded on the VeryLazy event\nvim.api.nvim_create_autocmd(\"FileType\", {\n  pattern = { \"markdown\" },\n  callback = function()\n    vim.opt_local.spell = true\n  end,\n})\n",
  "lua/plugins/colorscheme.lua": "return {\n  { \"folke/tokyonight.nvim\", opts = { style = \"night\" } },\n  {\n    \"LazyVim/LazyVim\",\n    opts = { colorscheme = \"tokyonight\" },\n  },\n}\n",
  "lua/plugins/editor.lua": "return {\n  {\n    \"folke/flash.nvim\",\n    opts = { modes = { search = { enabled = false } } },\n  },\n}\n",
  "lua/plugins/lsp.lua": "return {\n  {\n    \"neovim/nvim-lspconfig\",\n    opts = {\n      servers = { lua_ls = {}, pyright = {} },\n    },\n  },\n}\n",
  "lua/plugins/disabled.lua": "return {\n  { \"folke/noice.nvim\", enabled = false },\n}\n",
});

const pyCli = tree({
  "README.md": "# notes-cli\n\nKeep notes from the terminal.\n\n    notes add \"buy milk\"\n    notes list\n",
  "pyproject.toml": "[project]\nname = \"notes-cli\"\nversion = \"0.2.0\"\nrequires-python = \">=3.11\"\n\n[project.scripts]\nnotes = \"notes.cli:main\"\n",
  ".env.example": "NOTES_DB=~/.local/share/notes.db\n",
  "src/notes/__init__.py": "__version__ = \"0.2.0\"\n",
  "src/notes/cli.py": "import argparse\n\nfrom notes.store import Store\n\n\ndef main() -> None:\n    parser = argparse.ArgumentParser(prog=\"notes\")\n    sub = parser.add_subparsers(dest=\"cmd\")\n    sub.add_parser(\"list\")\n    args = parser.parse_args()\n    store = Store()\n    if args.cmd == \"list\":\n        for note in store.all():\n            print(note)\n",
  "src/notes/store.py": "import json\nfrom pathlib import Path\n\nDB = Path.home() / \".notes.json\"\n\n\nclass Store:\n    def all(self) -> list[str]:\n        if not DB.exists():\n            return []\n        return json.loads(DB.read_text())\n",
  "src/notes/utils.py": "def truncate(text: str, n: int = 40) -> str:\n    return text if len(text) <= n else text[: n - 1] + \"…\"\n",
  "tests/test_store.py": "from notes.store import Store\n\n\ndef test_all_returns_list():\n    assert isinstance(Store().all(), list)\n",
  "tests/test_utils.py": "from notes.utils import truncate\n\n\ndef test_truncate():\n    assert truncate(\"abc\", 2) == \"a…\"\n",
  "docs/": "",
});

export const WORKSPACES: WorkspaceDef[] = [
  { id: "web", name: "todo-web", description: "A small JavaScript to-do app.", root: webApp },
  { id: "nvim", name: "nvim", description: "A LazyVim config (~/.config/nvim), written in Lua.", root: nvimConfig },
  { id: "py", name: "notes-cli", description: "A Python command-line notes tool.", root: pyCli },
];

export function workspaceById(id: string): WorkspaceDef | undefined {
  return WORKSPACES.find((w) => w.id === id);
}
