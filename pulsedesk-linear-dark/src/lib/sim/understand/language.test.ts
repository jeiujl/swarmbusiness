import { describe, expect, it } from "vitest";
import { detectLanguage } from "./language";

describe("detectLanguage", () => {
  it.each([
    "Buenas tardes, se metió agua por el techo de la cocina con la lluvia de anoche. ¿Hablan español?",
    "mi esposo iba por la I-4 y lo choco un trailer. esta en el hospital y no puede hablar. que hago",
    "hola",
    "cuanto cuesta el botox",
    "me pegaron por detras",
  ])("reads Spanish: %s", (text) => expect(detectLanguage(text)).toBe("es"));

  it.each([
    "how much for a new roof",
    "Hola do you guys do botox",
    "me and my wife need the AC looked at",
    "leak",
    "",
    "Marisol said se habla espanol but I need this in English please, can you call me",
  ])("reads English: %s", (text) => expect(detectLanguage(text)).toBe("en"));
});
