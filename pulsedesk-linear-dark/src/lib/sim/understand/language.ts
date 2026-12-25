import type { Lead } from "@/lib/types";

export type Language = Lead["language"];

/** Small words that hold a sentence together: hard to avoid, and not shared by the two languages. */
const SPANISH = new Set(
  `hola buenas buenos dias tardes noches necesito quiero quisiera tengo tiene tienen hay esta estoy
  estan soy somos fue era que por para el la los las un una unos unas mi mis me se le les su sus tu
  con sin como cuanto cuanta cuantos cuando donde quien pero porque muy mas ya aqui ayer hoy manana
  gracias favor puede pueden podria hablan espanol ustedes usted lo de del al y o si ahora desde
  hasta sobre entre cada otro otra nada algo alguien esposo esposa hijo hija mama papa casa carro
  techo cuesta cuestan sale cobran precio seguro cita`.split(/\s+/),
);

const ENGLISH = new Set(
  `the a an is are was were be been i im ive you your youre yall we our my me it its he she they
  this that these those and or but with for from to of in on at by do does did dont doesnt can could
  would will wont have has had need want get got how much what when where who why there here just
  not some any out up if so as about`.split(/\s+/),
);

/** English unless the small words say otherwise: "Hola, do you guys do botox" is still English. */
export function detectLanguage(text: string): Language {
  const words = text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\p{M}'’]/gu, "")
    .split(/[^a-z]+/)
    .filter(Boolean);
  const count = (small: Set<string>) => words.filter((word) => small.has(word)).length;
  const spanish = count(SPANISH) + (/[¿¡ñ]/i.test(text) ? 2 : 0);
  return spanish >= 1 && spanish > count(ENGLISH) ? "es" : "en";
}
