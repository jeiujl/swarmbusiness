/*
 * Referral codes: a friendly word and four digits, like "otter4729". Easy to
 * read off a picture, easy to say out loud, hard to mistype. No 0 or 1, which
 * look like letters. Safe on the server, so /r/[code] and shared links can check
 * a code without a browser.
 */

/** Only ever add to this list. Taking a word away would break links people have already posted. */
const WORDS = (
  "acorn alpine amber anchor aspen aurora autumn badger banjo basil beacon birch bison bonsai breeze button " +
  "cactus camel candle canyon cello cherry cider citrus clover cobalt cocoa comet condor copper coral cotton " +
  "daisy domino dragon ember fable falcon fennel ferret fiddle finch forest garden garnet gecko ginger goose " +
  "guava harbor hazel heron hippo indigo island jasper kayak kettle koala lagoon lemon lilac lizard llama " +
  "lotus magnet mango maple marble meadow melon mocha moose muffin nectar nutmeg olive opal orbit orchid " +
  "otter panda papaya parrot pebble pecan pepper piano pickle pigeon pixel planet poppy puffin quartz quill " +
  "rabbit radish raven ribbon river robin rocket saddle salmon sierra silver spruce summit sunset tango teapot " +
  "temple tiger tomato tulip tundra turtle velvet violet waffle walnut willow window yarrow yogurt zebra zinnia"
).split(" ");

const DIGITS = "23456789";
const LENGTH = 4;

const SHAPE = /^([a-z]{4,6})[2-9]{4}$/;

/** Turns random bytes into a code. Takes at least five bytes. */
export function makeCode(bytes: Uint8Array): string {
  // Both lists are powers of two long, so taking the low bits favours nothing.
  let code = WORDS[bytes[0] % WORDS.length];
  for (let i = 1; i <= LENGTH; i++) code += DIGITS[bytes[i] % DIGITS.length];
  return code;
}

/**
 * The code in its one true spelling, or null if it isn't one of ours. Forgives
 * capitals, spaces and hyphens, because people type these from a picture.
 */
export function readCode(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 24) return null;
  const code = value.toLowerCase().replace(/[\s_-]+/g, "");
  const word = SHAPE.exec(code)?.[1];
  return word && WORDS.includes(word) ? code : null;
}
