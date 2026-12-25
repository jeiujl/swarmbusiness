"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { PROBLEM, settled, useJoin, type JoinSource } from "./join";
import { Joined } from "./Joined";
import "./landing.css";
import "./join.css";

/**
 * The email field and its button, as one control. Children go under it, and go
 * with it once there is nothing left to fill in.
 */
export function JoinForm({ source, fog, className, children }: { source: JoinSource; fog?: boolean; className?: string; children?: ReactNode }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const { status, email, submit } = useJoin();
  const mine = useJoin((s) => s.source === source);
  const problem = mine ? PROBLEM[status] : undefined;
  const sending = status === "sending";

  useEffect(() => {
    if (mine && status === "invalid") input.current?.focus();
  }, [mine, status]);

  if (settled(status)) return <Joined source={source} className={className} />;

  return (
    <form action={(form) => submit(source, form)} noValidate className={className}>
      <div className={cn("landing-field", fog ? "bg-raised" : "bg-fog")} data-wrong={!!problem}>
        <label htmlFor={id} className="sr-only">
          Email address
        </label>
        <input
          ref={input}
          id={id}
          name="email"
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={254}
          placeholder="Email address"
          defaultValue={email}
          aria-invalid={!!problem || undefined}
          aria-describedby={`${id}-problem`}
        />
        {/* People never see this. Scripts that fill in everything give themselves away. */}
        <div aria-hidden="true" className="absolute -left-[9999px]">
          <label>
            Website
            <input name="website" type="text" tabIndex={-1} autoComplete="off" />
          </label>
        </div>
        <button type="submit" aria-disabled={sending} className="landing-field-button">
          <span className={cn("transition-opacity duration-150", sending && "opacity-0")}>Join the waitlist</span>
          <span aria-hidden={!sending} className={cn("absolute inset-0 grid place-items-center transition-opacity duration-150", !sending && "opacity-0")}>
            Joining
          </span>
        </button>
      </div>
      <p id={`${id}-problem`} role="status" className="landing-problem">
        {problem}
      </p>
      {children}
    </form>
  );
}
