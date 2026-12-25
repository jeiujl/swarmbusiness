import type { VoiceProfile } from "@/lib/engine/types";

// STUB: replaced by the Voice & Writing Engine.

/** The same `voice-profile.md` the /voice-cloner skill writes, so the two are interchangeable. */
export function voiceProfileMarkdown(profile: VoiceProfile): string {
  return `# Voice profile: ${profile.creator.name}\n`;
}
