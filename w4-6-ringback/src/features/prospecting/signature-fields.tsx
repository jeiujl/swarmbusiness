"use client";

import { useState } from "react";
import { Field } from "@/components/ui/field";
import { TextInput } from "@/components/ui/inputs";
import { PROSPECTING_LIMITS } from "@/lib/settings";
import type { AgencyProfile } from "@/lib/types";
import { updateAgency } from "@/store";
import { TextButton } from "./text-button";

/**
 * Who the messages are from. The same name goes on every message, so this is one line until somebody
 * wants to change it. The boxes then stay open until another shop is picked: folding them away while
 * somebody reaches for the copy button would move the button from under the pointer.
 */
export function SignatureFields({ agency }: { agency: AgencyProfile }) {
  const filled = [agency.sender, agency.agency].map((text) => text.trim()).filter(Boolean);
  const [open, setOpen] = useState(false);

  if (!open) {
    const signed = filled.length > 0;
    return (
      <p className="flex flex-wrap items-baseline gap-x-2">
        <span className="wrap-anywhere">
          {signed ? `From ${filled.join(", ")}` : "Not signed yet."}
        </span>
        <TextButton onClick={() => setOpen(true)}>{signed ? "Change" : "Add your name"}</TextButton>
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2.5">
      <Field label="Your name">
        <TextInput
          autoFocus
          autoComplete="name"
          value={agency.sender}
          maxLength={PROSPECTING_LIMITS.sender}
          onChange={(sender) => updateAgency({ sender })}
        />
      </Field>
      <Field label="Your agency">
        <TextInput
          autoComplete="organization"
          value={agency.agency}
          maxLength={PROSPECTING_LIMITS.agency}
          onChange={(name) => updateAgency({ agency: name })}
        />
      </Field>
    </div>
  );
}
