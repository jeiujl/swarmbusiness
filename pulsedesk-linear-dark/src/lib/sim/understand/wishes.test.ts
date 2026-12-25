import { describe, expect, it } from "vitest";
import { readText } from "./text";
import { findWish } from "./wishes";

const wish = (text: string, storyTimes = false) => findWish(readText(text), storyTimes);

describe("findWish", () => {
  it.each([
    ["Do you have anything Thursday or Friday", { weekdays: [4, 5], label: "Thursday or Friday" }],
    ["Do you have anything Wed or Thurs after 3", { weekdays: [3, 4], fromHour: 15 }],
    ["do u guys do lip flips? how much and do you have anything tmrw", { inDays: 1 }],
    ["84 upstairs and climbing. anybody tonight?", { inDays: 0, label: "Today" }],
    ["Want a quote on one or both. After 5:30 works best.", { fromHour: 17.5, label: "After 5:30 PM" }],
    ["house in Flower Mound. Any weekday morning.", { weekdays: [1, 2, 3, 4, 5], untilHour: 12 }],
    ["not a nurse. Weekday mornings only please.", { weekdays: [1, 2, 3, 4, 5], untilHour: 12 }],
    ["fit me in for a hydrafacial before Friday? Afternoons are better", { beforeWeekday: 5, fromHour: 12 }],
    ["Option period ends Friday 5pm. Can someone look before then?", { beforeWeekday: 5 }],
    ["I'm at work, so call me after three. Thank you.", { fromHour: 15 }],
    ["¿se puede en pagos? Salgo del trabajo a las 4", { fromHour: 16 }],
    ["can you get me in today", { inDays: 0 }],
    ["We're up till about ten.", { untilHour: 22 }],
    ["Saturday works", { weekdays: [6] }],
  ])("%j", (text, expected) => expect(wish(text)).toMatchObject(expected));

  it.each([
    "hit a deer on 71 by polaris last nite",
    "It started Monday and I have a luncheon on Saturday",
    "A lady hit me on High Street Saturday. It was her fault",
    "ac running but blowing warm since this afternoon",
    "roof is 9 yrs old, we moved in after 14 years",
    "Never got the hail damage fixed. Adjuster is finally coming Friday",
    "Good morning, I need a quote",
    "The heat went out about noon",
    "someone hit me monday",
  ])("does not mistake the story for a wish: %j", (text) => expect(wish(text)).toBeUndefined());

  it("tells a visit from the working hours of a cleaning crew", () => {
    expect(wish("need someone m-th after 6. do yall do medical", true)).toBeUndefined();
    expect(wish("We need somebody Monday through Friday after six thirty", true)).toBeUndefined();
    expect(wish("Can you strip and wax it? Building is free Mon-Wed.", true)).toMatchObject({
      weekdays: [1, 2, 3],
    });
    expect(wish("can you walk it thursday", true)).toMatchObject({ weekdays: [4] });
  });

  it("tells when to call from when the crash was", () => {
    expect(wish("hit and run on bayshore thursday morning, i was on my bike", true)).toBeUndefined();
    expect(wish("I'm at work, so call me after three. Thank you.", true)).toMatchObject({ fromHour: 15 });
    expect(wish("I'm calling for him. We're up till about ten.", true)).toMatchObject({ untilHour: 22 });
  });
});
