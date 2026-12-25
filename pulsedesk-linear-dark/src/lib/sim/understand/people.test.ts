import { describe, expect, it } from "vitest";
import { findName } from "./people";

describe("findName", () => {
  it.each([
    ["Hey, this is Denise Broussard over in Lake Highlands. I've got water", "Denise Broussard"],
    ["This is Greg Whitfield off Peavy. Your crew left nails", "Greg Whitfield"],
    ["My name is Walter Jernigan. I'm 81.", "Walter Jernigan"],
    ["my name is walter jernigan and my heat is out", "Walter Jernigan"],
    ["Yes, this is Carol Dettweiler, D-E-T-T-W-E-I-L-E-R. A lady hit me", "Carol Dettweiler"],
    ["Jim Ratliff here. Got a 2015 Equinox", "Jim Ratliff"],
    ["Roger Applewhite. Got hit on the Howard Frankland", "Roger Applewhite"],
    ["Hi, it's Sheila McCandless. My husband was", "Sheila McCandless"],
    ["hi its walt from the church. can yall do 700", "Walt"],
    ["Hey, this is Rashad, I'm the super on an upfit", "Rashad"],
    ["Hi, this is Lorena with the childcare center", "Lorena"],
    ["Hi I'm Dana, my roof is leaking", "Dana"],
    ["roof leak in the kitchen, please call. Thanks, Dana Whitlock", "Dana Whitlock"],
    ["Hola, me llamo Yesenia Cárdenas", "Yesenia Cárdenas"],
    ["Hola soy Marisol, necesito una cita", "Marisol"],
    ["This is Siobhán O'Neill-Castañeda, calling about my car", "Siobhán O'Neill-Castañeda"],
  ])("finds the name in %j", (text, name) => {
    const found = findName(text);
    expect(found?.name).toBe(name);
    expect(text.slice(found?.span.start, found?.span.end).toLowerCase()).toBe(name.toLowerCase());
  });

  it.each([
    "I'm Indian and got burned at a place in Tempe",
    "I'm Black. What would you do instead",
    "this is urgent",
    "THIS IS URGENT CALL ME",
    "It's Monday and nobody called",
    "its the gray rav4",
    "Is this Kennedy Blvd",
    "it's Kennedy Blvd by the bridge",
    "I'm home most of the day. Thank you.",
    "Hail Damage. Need someone out here",
    "Smell gas. Help",
    "thanks",
    "Good morning. Can Megan fit me in",
    "",
  ])("finds none in %j", (text) => expect(findName(text)).toBeUndefined());
});
