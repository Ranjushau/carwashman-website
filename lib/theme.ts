export const themeKey = "rinse-lane-theme";
export const darkPreference = "(prefers-color-scheme: dark)";
export type Theme = "light" | "dark";

// The blocking pre-hydration theme script now lives at /public/theme-init.js
// (loaded via a plain <script src>) instead of an inline dangerouslySetInnerHTML
// block, so the site can ship a strict Content-Security-Policy with no
// 'unsafe-inline' in script-src. Keep public/theme-init.js in sync with the
// logic below if you change how the theme choice is read.
