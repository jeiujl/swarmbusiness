export const PANELS_KEY = "spendguard.panels";

/**
 * Runs while the browser is still reading <head>, before anything is painted, so a person who chose light panels never
 * sees graphite ones first. The server always sends graphite. In its own file because the layout is a server component.
 */
export const PANELS_SCRIPT =
  `try{if(localStorage.getItem("${PANELS_KEY}")==="light")document.documentElement.dataset.panels="light"}catch{}`;
