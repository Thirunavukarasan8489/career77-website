/**
 * Runs before first paint. It reads the theme cookie in the browser, so pages stay static.
 * The text must not change per request: proxy.ts allows it on portal pages by its hash.
 */
export const THEME_SCRIPT =
  "(function(){try{var m=document.cookie.match(/(?:^|; )theme=(light|dark)/),t=m?m[1]:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.dataset.theme=t}catch(e){}})()";

export type ThemeChoice = "light" | "dark" | "system";
