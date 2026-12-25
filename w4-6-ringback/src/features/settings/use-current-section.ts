import { useState, useSyncExternalStore } from "react";
import { SETTINGS_SECTIONS, type SettingsSection } from "@/lib/settings-edit";

const [FIRST] = SETTINGS_SECTIONS;
const LAST = SETTINGS_SECTIONS.at(-1) ?? FIRST;

/** The section an address points at: "/settings#alerts". */
export function sectionInAddress(): SettingsSection | null {
  const wanted = window.location.hash.slice(1);
  return SETTINGS_SECTIONS.find((section) => section === wanted) ?? null;
}

/**
 * Watches which section is being read. A section somebody asked for by link counts as current until they
 * scroll on, because the last few may be too short to reach the top of the window.
 */
function watchSections() {
  let asked: { section: SettingsSection; y: number } | null = null;

  const read = (): SettingsSection => {
    if (asked && Math.abs(window.scrollY - asked.y) < 3) return asked.section;
    const { scrollHeight, clientHeight } = document.documentElement;
    const line = clientHeight * 0.3;
    if (window.scrollY > 0 && window.scrollY + clientHeight >= scrollHeight - 2) return LAST;
    return (
      SETTINGS_SECTIONS.findLast((section) => {
        const element = document.getElementById(section);
        return element !== null && element.getBoundingClientRect().top <= line;
      }) ?? FIRST
    );
  };

  const subscribe = (onChange: () => void) => {
    const follow = () => {
      const section = sectionInAddress();
      asked = section && { section, y: window.scrollY };
      onChange();
    };
    follow();
    window.addEventListener("hashchange", follow);
    window.addEventListener("scroll", onChange, { passive: true });
    window.addEventListener("resize", onChange);
    return () => {
      window.removeEventListener("hashchange", follow);
      window.removeEventListener("scroll", onChange);
      window.removeEventListener("resize", onChange);
    };
  };

  return { read, subscribe };
}

export function useCurrentSection(): SettingsSection {
  const [watch] = useState(watchSections);
  return useSyncExternalStore(watch.subscribe, watch.read, () => FIRST);
}

/** Scrolls to a section and puts it in the address, so the link can be copied. */
export function goToSection(section: SettingsSection): void {
  const element = document.getElementById(section);
  if (window.location.hash === `#${section}`) element?.scrollIntoView();
  else window.location.hash = section;
  element?.focus({ preventScroll: true });
}
