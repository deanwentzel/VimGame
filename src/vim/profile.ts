// Editor profile defaults (spec §2a). "lazyvim" = Neovim + LazyVim's default options;
// "neovim" = `nvim -u NONE` defaults.

import type { Profile, VimOptions } from "../types";

export function defaultOptions(profile: Profile = "lazyvim"): VimOptions {
  if (profile === "neovim") {
    return {
      profile, ignorecase: false, smartcase: false, hlsearch: true, tabstop: 8, shiftwidth: 8,
      expandtab: false, shiftround: false, autoindent: true, smartindent: false, autopairs: false,
      smartEnter: false, number: false, relativenumber: false, wrapscan: true, escMapping: "",
    };
  }
  // LazyVim lua/lazyvim/config/options.lua (defaults as of LazyVim v14+)
  return {
    profile, ignorecase: true, smartcase: true, hlsearch: true, tabstop: 2, shiftwidth: 2,
    expandtab: true, shiftround: true, autoindent: true, smartindent: true, autopairs: true,
    smartEnter: true, number: true, relativenumber: true, wrapscan: true, escMapping: "",
  };
}
