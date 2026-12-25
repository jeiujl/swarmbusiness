"use client";

import { useCallback, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { SITE } from "@/content/site";
import { cn } from "@/lib/cn";
import { originOf } from "@/lib/sim/page";
import { sim } from "@/lib/sim/store";
import { Alert } from "./Alert";
import { Composer } from "./Composer";
import { ContactSheet } from "./ContactSheet";
import { Header } from "./Header";
import { PlusMenu } from "./PlusMenu";
import { liftOff, Reactions, type Lifted } from "./Reactions";
import { Screen, type Surface } from "./screen";
import { Thread } from "./Thread";
import "./messages.css";

type MessagesProps = {
  surface: Surface;
  live: boolean;
  /** Drawn too small to use: any tap opens it full size. */
  glance?: boolean;
  onOpen?: () => void;
  onBack: () => void;
  className?: string;
  /** Things that belong to the device rather than to Messages. */
  children?: ReactNode;
};

type Over = "menu" | "contact" | "video" | null;

/** One whole Messages screen. The phone, full-screen mode and the dock are all this. */
export function Messages({ surface, live, glance = false, onOpen = () => {}, onBack, className, children }: MessagesProps) {
  const [screen] = useState(() => new Screen());
  const plus = useRef<HTMLButtonElement>(null);
  const contact = useRef<HTMLButtonElement>(null);
  const video = useRef<HTMLButtonElement>(null);
  const [away, setAway] = useState(false);
  const [held, setHeld] = useState<Lifted | null>(null);
  const [over, setOver] = useState<Over>(null);
  const close = useCallback(() => setOver(null), []);
  const letGo = useCallback(() => setHeld(null), []);

  const escape = (e: KeyboardEvent) => {
    if (e.key === "Escape" && surface !== "phone") onBack();
  };

  return (
    <div
      className={cn("phone-app", className)}
      data-surface={surface}
      data-glance={glance || undefined}
      onKeyDown={escape}
      onClick={glance ? (e) => !(e.target as Element).closest("button, textarea, label") && onOpen() : undefined}
    >
      <div className="phone-main" data-under={over ?? (held ? "held" : undefined)} inert={over !== null || held !== null}>
        <Thread surface={surface} live={live} glance={glance} screen={screen} held={held?.id ?? null} onHold={(id) => setHeld(liftOff(id, screen))} onAway={setAway} />
        <div className="phone-dissolve" aria-hidden="true" />
        <div inert={glance}>
          <Header surface={surface} contact={contact} video={video} onBack={onBack} onContact={() => setOver("contact")} onVideo={() => setOver("video")} />
        </div>
        <Composer surface={surface} glance={glance} screen={screen} away={away} menuOpen={over === "menu"} plus={plus} onMenu={() => setOver("menu")} onOpen={onOpen} />
      </div>

      {children}

      {over === "menu" && (
        <PlusMenu
          onClose={close}
          onPick={(id, el) => {
            const from = originOf(el);
            close();
            sim().play(id, from);
          }}
        />
      )}
      {over === "contact" && <ContactSheet onClose={close} />}
      {over === "video" && <Alert title={`${SITE.name} only texts.`} message="No calls, no video. Type to it like you would to anyone." actions={[{ label: "OK", run: close, tone: "bold" }]} onClose={close} />}
      {held && <Reactions key={held.id} at={held} onClose={letGo} />}
    </div>
  );
}
