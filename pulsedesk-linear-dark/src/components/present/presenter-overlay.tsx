"use client";

import { useLayoutEffect } from "react";
import { toast } from "@/components/ui";
import { usePresentation } from "@/lib/present";
import { readDemoLink } from "@/lib/present/links";
import { useNotesHost } from "@/lib/present/notes-host";
import { forgetPitch, readSavedPitch } from "@/lib/present/saved-pitch";
import { useUi } from "@/lib/store";
import { NotesBlockedDialog } from "./notes-blocked-dialog";
import { PersonalizeDialog } from "./personalize-dialog";
import { PresenterBar } from "./presenter-bar";

/** Mounted by the shell at all times: the notes window stays connected between two pitches. */
export function PresenterOverlay() {
  const presenting = useUi((state) => state.presenting);

  useNotesHost({
    onClosed: () => {
      if (!useUi.getState().presenting) return;
      toast({
        title: "Notes window closed",
        description: "Press N to show the notes here.",
      });
    },
  });

  // Before the first paint, so a reload in the middle of a call never shows the menu.
  useLayoutEffect(() => {
    // A link made for a prospect opens without the script, even in the caller's own tab.
    if (readDemoLink(window.location.search)) forgetPitch();
    const saved = readSavedPitch();
    if (saved && !useUi.getState().presenting) usePresentation.getState().resume(saved);
  }, []);

  return (
    <>
      {presenting && <PresenterBar />}
      <PersonalizeDialog />
      <NotesBlockedDialog />
    </>
  );
}
