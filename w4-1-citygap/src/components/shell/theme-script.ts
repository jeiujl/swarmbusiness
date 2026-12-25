import { UI_STORAGE_KEY } from "@/lib/state/storage-keys";

/** Applies the saved theme before the first paint, so night mode never flashes white. */
export const THEME_SCRIPT = `try{var s=JSON.parse(localStorage.getItem(${JSON.stringify(
  UI_STORAGE_KEY,
)})||"{}");if(s.state&&s.state.theme==="night")document.documentElement.dataset.theme="night"}catch(e){}`;
