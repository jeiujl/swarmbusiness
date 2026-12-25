"use client";

import { Button, Dialog, DialogClose, DialogContent } from "@/components/ui";
import { notesUrl, useNotesWindow } from "@/lib/present/notes-host";

const close = () => useNotesWindow.setState({ isBlocked: false });

/** A link the caller presses themselves gets past any pop-up blocker. */
export function NotesBlockedDialog() {
  const isBlocked = useNotesWindow((state) => state.isBlocked);
  return (
    <Dialog open={isBlocked} onOpenChange={close}>
      {isBlocked && (
        <DialogContent
          title="The browser blocked the notes window"
          footer={
            <>
              <DialogClose asChild>
                <Button>Cancel</Button>
              </DialogClose>
              <Button asChild variant="primary">
                <a href={notesUrl()} target="_blank" rel="noopener" onClick={close}>
                  Open notes in a tab
                </a>
              </Button>
            </>
          }
        >
          <p className="text-base text-pretty text-ink-2">
            Open the notes in a tab instead. Then drag the tab out of this window, onto your second
            screen.
          </p>
        </DialogContent>
      )}
    </Dialog>
  );
}
