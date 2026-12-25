import { hasMissed, lastCall, sayDay, sayWhen } from "@/lib/prospects";
import { addDays, at, dayOf, daysBetween, formatTime } from "@/lib/time";
import type { AgencyProfile, DayKey, Prospect, TestCallResult } from "@/lib/types";

/*
 * What to say to each shop. Every message was written from the notes of its own test call, so it says
 * what the tester heard and nothing the notes do not back up. Read a new one out loud before adding
 * it. It should sound like somebody who called and listened: the day, the time, what they heard, and
 * one small thing to ask. No praise, no pressure, no figures, no guess at who is a "he" or a "she".
 */

export type DraftChannel = "phone" | "email" | "text";

export const CHANNEL_LABEL: Record<DraftChannel, string> = {
  phone: "Phone opener",
  email: "Email",
  text: "Text message",
};

export interface Draft {
  channel: DraftChannel;
  /** Why this one goes out this way, in one line. */
  because: string;
  /** The message as first written, without the signature. */
  body: string;
}

/** The test calls in words. Calls count from the newest, which is 0. */
interface Call {
  /** "last night at 9:22 PM", "Wednesday at 8:41 PM" */
  when: string;
  /** "last night", "Wednesday", "December 16" */
  day: string;
  /** "last night", "on Wednesday", "on December 16" */
  on: string;
  /** "9:22 PM" */
  time: string;
  /** "twelve" */
  rings: string;
  /** The day after the call: "yesterday", "on Tuesday". */
  nextDay: string;
}

interface Script {
  channel: DraftChannel;
  /** How the calls ended when this was written, newest first. Once that changes it no longer fits. */
  calls: readonly TestCallResult[];
  /** One entry per paragraph. */
  write: (latest: Call, earlier: Call) => string[];
}

const NUMBERS =
  "no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty".split(
    " ",
  );

function inWords(prospect: Prospect, index: number, today: DayKey): Call {
  const call = prospect.testCalls[index] ?? prospect.testCalls[0];
  if (!call) return { when: "", day: "", on: "", time: "", rings: "", nextDay: "" };
  const withOn = (moment: string) => {
    const day = sayDay(moment, today);
    return daysBetween(dayOf(moment), today) > 1 ? `on ${day}` : day;
  };
  return {
    when: sayWhen(call.at, today),
    day: sayDay(call.at, today),
    on: withOn(call.at),
    time: formatTime(call.at),
    rings: NUMBERS[call.rings] ?? String(call.rings),
    nextDay: withOn(at(addDays(dayOf(call.at), 1), "12:00")),
  };
}

// prettier-ignore
const SCRIPTS: Readonly<Record<string, Script>> = {
  "highwater-restoration": {
    channel: "phone",
    calls: ["voicemail", "no_answer"],
    write: (latest, earlier) => [
      `I’m not calling about a flood. I’m the one who rang you ${latest.when} and listened to four minutes of hold music before it went to voicemail. When I tried ${earlier.on} it never got as far as the music, it just rang out.`,
      `That’s the gap I work on. When nobody can pick up, the caller gets a text, and you get the address and what’s wet.`,
      `Who over there decides how the phones work?`,
    ],
  },
  "quillan-drain-plumbing": {
    channel: "phone",
    calls: ["no_answer", "no_answer"],
    write: (latest, earlier) => [
      `You advertise 24/7, so I tried it. ${sentence(latest.when)} I let it ring ${latest.rings} times. No voicemail, no menu, nothing. The week before, it was ${earlier.rings} rings and then the line went quiet.`,
      `I’m not a customer, and I’m not here to give you a hard time. If it were my phone, I’d want somebody to tell me.`,
      `There’s a way to have it text people back when nobody can get to it. Can I take two minutes to show you what the caller would see?`,
    ],
  },
  "weatherby-cole-roofing": {
    channel: "email",
    calls: ["no_answer", "voicemail"],
    write: (latest) => [
      `Subject: Your storm line rang out ${latest.day}`,
      `Hi,`,
      `I tried the storm line on your website ${latest.when} and let it ring ${latest.rings} times. Nobody picked up. A week earlier I’d called the office, and that voicemail tells people to call the storm line.`,
      `So somebody with water coming through the ceiling gets sent from one number to another that nobody is answering.`,
      `I set up something for that. The person gets a text within seconds, answers two or three questions, and it’s all waiting for whoever comes down off the roof first. Could I send you a short example to look at?`,
    ],
  },
  "pardoe-daughters-plumbing": {
    channel: "email",
    calls: ["voicemail", "voicemail"],
    write: (latest, earlier) => [
      `Subject: Your 24 hour line, ${latest.when}`,
      `Hi,`,
      `Your greeting says 24 hour service and then asks for a message. I heard it ${latest.when}, and I’d heard the same one, word for word, ${earlier.on}. Nobody had called back by the next morning.`,
      `If the voicemail is the plan, I can help make it a better one: the caller is texted straight away, says what’s wrong, and you see it while there’s still time to do something. If it isn’t the plan, I thought you’d want to know.`,
      `Is somebody meant to be carrying that phone at night?`,
    ],
  },
  "drybarn-restoration": {
    channel: "phone",
    calls: ["no_answer"],
    write: (latest) => [
      `Your listing says open 24 hours, so I called ${latest.when} to see who’d pick up. ${sentence(latest.rings)} rings, no one. My guess is that whoever had the phone was down in somebody’s basement with a pump, and fair enough.`,
      `That’s the moment I can cover. The person calling is asked by text what happened and where, and it’s there on your phone when you come back up the stairs.`,
      `Would you have ten minutes some morning for me to show you?`,
    ],
  },
  "snowdrift-furnace-ac": {
    channel: "phone",
    calls: ["voicemail", "voicemail"],
    write: (latest) => [
      `Your phone menu says press 1 for emergencies. I pressed 1 ${latest.when} and got the same voicemail as everybody else. The time before that I stayed on the emergency option for a full minute, and it was the voicemail again.`,
      `If it’s broken, I figured you’d sooner hear it from me than from a customer. If it’s set up that way on purpose, I can show you something that asks what’s wrong by text and only wakes you for the real ones.`,
      `Is option 1 supposed to ring somebody?`,
    ],
  },
  "larkfield-electrical": {
    channel: "email",
    calls: ["voicemail", "voicemail"],
    write: (latest, earlier) => [
      `Subject: Your website and your voicemail don’t agree`,
      `Hi,`,
      `Your website says always open. When I called ${latest.when}, the greeting said Monday to Friday, 8 to 4. I’d tried ${earlier.on} too, and it read out the office hours and hung up.`,
      `Somebody with half the house in the dark won’t know which one to believe.`,
      `If you don’t take calls at night, changing one line on the website fixes it, and you don’t need me for that. If you do, I can help with the ones you can’t get to: they get a text back, and you see what’s going on before you decide to drive out.`,
      `Which would you rather it was?`,
    ],
  },
  "fennick-restoration": {
    channel: "phone",
    calls: ["voicemail"],
    write: (latest) => [
      `Thanks for calling me back at noon ${latest.nextDay}. I’d rung ${latest.when}, and your greeting says a manager will call within the hour, so I’d stopped expecting it.`,
      `I should be straight with you, I wasn’t flooded. I was finding out what happens when somebody is. The callback did come. It just came the next day.`,
      `What I set up is a text that goes out while you’re still tracking down the manager, so the caller knows you’ve got it. Is that worth ten minutes to you?`,
    ],
  },
  "ashbolt-hvac": {
    channel: "email",
    calls: ["no_answer"],
    write: (latest) => [
      `Subject: Your line cut off after ${latest.rings} rings`,
      `Hi,`,
      `Somebody should check your phone after hours. I called ${latest.when}. It rang ${latest.rings} times and cut off, with no greeting and nothing to tell me I had the right place.`,
      `Try it from another phone tonight. If you hear what I heard, it may only need a call to the phone company.`,
      `If the line turns out to be fine and there’s just nobody in at that hour, that part I can fix. Want me to send you the text a caller would get in place of a dead line?`,
    ],
  },
  "otterbrook-plumbing": {
    channel: "phone",
    calls: ["no_answer"],
    write: (latest) => [
      `I want to tell you what your phone did ${latest.on}. I called at ${latest.time}. ${sentence(latest.rings)} rings, then a click, like somebody was picking up, then dead air. I hung up without knowing if I’d reached you.`,
      `It could be a voicemail that has stopped working, so it’s worth a look even if you never hear from me again. In the meantime a text back to the caller would beat a click, and that’s a thing I set up for plumbers.`,
      `Has anybody else mentioned it to you?`,
    ],
  },
  "szymko-electric": {
    channel: "text",
    calls: ["no_answer", "no_answer"],
    write: (latest, earlier) => [
      `Hi, two of the missed calls on your phone from ${earlier.day} are mine, ${earlier.time} and ${latest.time}. ${sentence(latest.rings)} rings each and no voicemail, so here’s a text instead. That’s my whole pitch: when you can’t pick up, the caller gets a text and tells you what’s wrong. Want to see what yours could say?`,
    ],
  },
  "vasko-lund-plumbing": {
    channel: "text",
    calls: ["no_answer"],
    write: (latest) => [
      `Hi, I tried Vasko & Lund ${latest.when}. ${sentence(latest.rings)} rings, then a fast busy signal. If that’s news to you, call your own number from another phone and have a listen. I’m not after a quote. I set phones up to text people back, so I notice these things. Mind if I try you again in the daytime?`,
    ],
  },
  "slatebrook-roofing": {
    channel: "text",
    calls: ["no_answer"],
    write: (latest) => [
      `Hi, I hope this is still Slatebrook Roofing. I called ${latest.when}. It rang ${latest.rings} times and there’s no voicemail set up, so somebody with a leak has nowhere to leave an address. I can help you switch the voicemail on, or have a text go back to them. Which would be handier?`,
    ],
  },
  "copperjay-electric": {
    channel: "email",
    calls: ["no_answer"],
    write: (latest) => [
      `Subject: ${sentence(latest.rings)} rings, a tone, then nothing`,
      `Hi,`,
      `That’s what I got when I called you ${latest.when}. If the tone was your voicemail, it never said so, and I couldn’t tell whether anything was recording.`,
      `There’s a plainer way to do it. A text goes back saying who you are, that you saw the call, and asking what’s gone wrong. May I send you one to read?`,
    ],
  },
  "halloway-mechanical": {
    channel: "phone",
    calls: ["no_answer", "answered"],
    write: (latest, earlier) => [
      `I’ve called you twice now. ${sentence(earlier.on)} at ${earlier.time} somebody was locking up and told me to try in the morning, which is fair. Then I tried the emergency number on your website ${latest.when}. ${sentence(latest.rings)} rings, nobody.`,
      `If that number rings on a desk in a dark office, I can show you how to have it text the caller back instead.`,
      `Where does it go after hours?`,
    ],
  },
  "ferncastle-plumbing": {
    channel: "email",
    calls: ["voicemail", "voicemail"],
    write: (latest, earlier) => [
      `Subject: Your mailbox is full`,
      `Hi,`,
      `I’d have said this in a voicemail, but there’s no room for one. Your mailbox was full ${latest.when}, and it was full ${earlier.on} when I first tried.`,
      `Clear it tonight if you can, whatever you think of the rest of this email. There may be people in there waiting to hear from you.`,
      `The rest is short. I set up a text that answers the calls you miss, so nobody has to leave a message at all. Would you like to see one written for a plumber?`,
    ],
  },
  "dovetail-ridge-roofing": {
    channel: "text",
    calls: ["no_answer"],
    write: (latest) => [
      `Hi, I’m looking for Dovetail Ridge Roofing. I called ${latest.when} and a recording said the customer is unavailable. It didn’t say which customer, so I wasn’t sure I had you. Is this the right number for a roofing job? If it is, I have an idea for what callers could get instead.`,
    ],
  },
  "tibbet-plumbing": {
    channel: "text",
    calls: ["voicemail"],
    write: (latest) => [
      `Hi, I think I got your cell ${latest.when}. The greeting is just a first name, nothing about plumbing, so I’m not certain I had the right person. Was that Tibbet Plumbing? If it was, it’s worth adding the shop’s name. I’ve also got a way to have a text go out when both your hands are full.`,
    ],
  },
  "kestrel-row-heating-air": {
    channel: "text",
    calls: ["voicemail"],
    write: (latest) => [
      `Hi, I called ${latest.when} and your greeting says to expect a call within two business days. Good to be told, but with no heat or no AC I’d have kept dialling. There’s a text I can set up that goes out right away and shows you which ones can’t wait two days. Would that be any use to you?`,
    ],
  },
  "harrowgate-plumbing-gas": {
    channel: "email",
    calls: ["answered", "voicemail"],
    write: (latest, earlier) => [
      `Subject: What your answering service couldn’t tell me`,
      `Hi,`,
      `They picked up on the first ring ${latest.when} and took my number. What they couldn’t tell me was when a plumber would call. When I tried ${earlier.on} they were busy themselves, and I ended up in voicemail.`,
      `Keep them. I’m not writing to talk you out of having a person on the phone. What I’d add is a text to the caller that asks what’s wrong and offers a time, and that steps in when all their lines are taken.`,
      `Would you be open to a short call about how the two could work together?`,
    ],
  },
  "tamblyn-rook-heating": {
    channel: "email",
    calls: ["voicemail"],
    write: (latest) => [
      `Subject: Last season’s hours on your voicemail`,
      `Hi,`,
      `Just a heads up. I called ${latest.when} and your greeting is still giving out last season’s hours. It’s the sort of thing you only catch by calling your own number.`,
      `One thought while you’re changing it. A greeting can only tell people when to call back. A text can ask what’s wrong and have it waiting for you in the morning.`,
      `If I wrote one with your name on it, would you take a look?`,
    ],
  },
  "tallgable-roofing": {
    channel: "email",
    calls: ["voicemail"],
    write: (latest) => [
      `Subject: You asked for an address and photos`,
      `Hi,`,
      `That’s what your voicemail said when I called ${latest.when}: send the address and some photos by email. I don’t have a roof for you, I’m afraid. I was only listening to what a customer hears.`,
      `Whoever hears that has to write down your email, find the photos and type it all out, maybe with a bucket under the drip. The same request works as a text. You miss the call, they’re asked for the address and a photo, and the phone is already in their hand.`,
      `Could I show you that next to what you have now?`,
    ],
  },
  "brightwick-electric": {
    channel: "email",
    calls: ["voicemail"],
    write: (latest) => [
      `Subject: What should somebody do if the panel is hot?`,
      `Hi,`,
      `I called ${latest.when}. Your greeting is clear, and it gave me this address for quotes. It doesn’t say what to do about something that can’t wait for one.`,
      `If you don’t take night calls, that’s a perfectly good answer, and one more sentence in the greeting would cover it. If you do want the urgent ones, there’s a simple way to sort them from the quotes by text.`,
      `Which way do you lean?`,
    ],
  },
  "cinder-hill-roofing": {
    channel: "email",
    calls: ["voicemail"],
    write: (latest) => [
      `Subject: Your voicemail doesn’t say Cinder Hill`,
      `Hi,`,
      `I called ${latest.when} and got the phone company’s own greeting. No business name and no hours, so I couldn’t tell if I’d reached a roofer or somebody’s kitchen.`,
      `Recording your own would fix most of that. To go one step further, callers could get a text from you, by name, asking what’s going on with the roof.`,
      `Would you read one if I sent it over?`,
    ],
  },
  "wexcombe-heating-cooling": {
    channel: "phone",
    calls: ["answered", "answered"],
    write: (latest) => [
      `You don’t need what I sell, and I wanted to call and say so. I ring shops around here after hours to see who picks up. ${sentence(latest.when)} your dispatcher asked me for the model number and offered a visit that night. The time before it was the same dispatcher, two rings, and a one hour window.`,
      `So it’s one question and I’ll let you go. What happens to the phone when that dispatcher has a night off?`,
    ],
  },
  "sequeira-bros-roofing": {
    channel: "phone",
    calls: ["answered"],
    write: (latest) => [
      `I called ${latest.when} and one of the brothers picked up over a nail gun and offered me a Saturday. So I’m not going to tell you that you miss calls.`,
      `It did mean somebody stopped work to take it. If you’d ever rather let it ring and have a text get the address for you, I can show you how that looks.`,
      `Would a rainy day be a better time to talk?`,
    ],
  },
  "perovic-sons-electric": {
    channel: "phone",
    calls: ["answered"],
    write: (latest) => [
      `When I called ${latest.when} a kid answered, then passed the phone over, and I was offered a visit two days out. So the phone gets answered at your place, by whoever is nearest to it.`,
      `I only wondered if you’d like your evenings back. Calls after supper could get a text first, with the urgent ones still coming through to you.`,
      `If that’s no use, say so and I won’t call again. Is it something you’d look at?`,
    ],
  },
  "marrowstone-restoration": {
    channel: "phone",
    calls: ["answered"],
    write: (latest) => [
      `I’ll save you some time: there’s nothing here for you to buy. I test how shops pick up after hours. You had it on the second ring ${latest.when}, and the first thing I was asked was whether the water was off yet.`,
      `I work with the shops where it doesn’t go like that. If there’s a plumber or a roofer you send work to who’s impossible to reach at night, would you pass them my name?`,
    ],
  },
  "brass-kettle-plumbing": {
    channel: "phone",
    calls: ["answered"],
    write: (latest) => [
      `I called ${latest.when} and got the owner at home, with a price range and an offer of 8 AM. So you do pick up, and I won’t pretend otherwise.`,
      `What I’m curious about is whether the owner wants to be the one doing it. If taking calls at supper is fine, we’re done here. If it isn’t, I’ve got something that takes the evening ones and only rings through when it can’t wait.`,
      `Is the owner around to ask?`,
    ],
  },
  "dhanoa-home-heating": {
    channel: "phone",
    calls: ["answered"],
    write: (latest) => [
      `We may have spoken already. I called ${latest.when}, and whoever picked up was in the truck and had a time for me in the morning. I wasn’t booking, and I should have said so then. I was seeing who picks up after six, and you do.`,
      `The only hole I can think of is two people calling at once while you’re driving. Does that happen enough to bother you?`,
    ],
  },
};

/** "thirteen" at the start of a sentence. */
function sentence(words: string): string {
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const MAILBOX_FULL = /mailbox (is|was) full/i;
const ANSWERING_SERVICE = /answering service/i;

/**
 * For a shop without a message of its own, or one that has been called again since its message was
 * written. Plainer, but still only what the call showed, with the tester's own note quoted.
 */
type Written = Pick<Draft, "channel" | "body">;

function writeFromNotes(prospect: Prospect, today: DayKey): Written {
  const call = lastCall(prospect);
  const { when, on } = inWords(prospect, 0, today);
  const written: DraftChannel = prospect.website === null ? "text" : "email";
  const letter = (subject: string, ...paragraphs: string[]): Written => ({
    channel: written,
    body:
      written === "email"
        ? [`Subject: ${subject}`, "Hi,", ...paragraphs].join("\n\n")
        : `Hi, ${paragraphs.join(" ")}`,
  });

  if (!call) {
    return {
      channel: "phone",
      body: "I’m calling shops around here to ask one thing. When somebody rings you after six and nobody can get to the phone, what do they hear?",
    };
  }
  const note = `I wrote down “${call.note}”`;

  if (prospect.testCalls.some((test) => ANSWERING_SERVICE.test(test.note))) {
    return letter(
      "Your answering service",
      `I called ${when} and reached your answering service. ${note}`,
      `I wouldn’t change that. I’d put a text beside it that asks the caller what’s wrong and offers a time.`,
      `Would you be open to a short call about how the two could work together?`,
    );
  }
  if (!hasMissed(prospect)) {
    return {
      channel: "phone",
      body: [
        `I called ${when} to see who picks up after hours, and you did. ${note}`,
        `So I’m not going to tell you that you miss calls. What happens when two come in at once?`,
      ].join("\n\n"),
    };
  }
  if (MAILBOX_FULL.test(call.note)) {
    return letter(
      "Your mailbox is full",
      `I tried to leave you a message ${on} and the mailbox was full.`,
      `It’s worth clearing it tonight. After that, I can show you a text that answers the calls you miss, so nobody has to leave a message.`,
      `Would you like to see one?`,
    );
  }
  if (prospect.claims247) {
    return {
      channel: "phone",
      body: [
        `You advertise 24/7, so I called ${when} to see. ${note}`,
        `When nobody can get to the phone, the caller could get a text instead, and you’d see what’s wrong and where.`,
        `Can I take two minutes to show you?`,
      ].join("\n\n"),
    };
  }
  if (call.result === "voicemail") {
    return letter(
      `Your voicemail, ${when}`,
      `I called ${when} and got your voicemail. ${note}`,
      `Some people leave a message and some keep dialling. A text back catches the second kind too.`,
      `May I send you an example?`,
    );
  }
  return letter(
    `I called ${when}`,
    `I called ${when} and nobody picked up. ${note}`,
    `I help shops with the calls they can’t get to: the caller gets a text, and you get the address and the problem.`,
    `May I send you an example?`,
  );
}

function whyThisWay(prospect: Prospect, channel: DraftChannel): string {
  if (channel === "text") return "No website to write to, so text the number you called.";
  if (channel === "phone") {
    return hasMissed(prospect)
      ? "For the daytime, when somebody picks up."
      : "They pick up, so call instead of writing.";
  }
  return MAILBOX_FULL.test(lastCall(prospect)?.note ?? "")
    ? "Their mailbox is full, so put it in writing."
    : "To the address on their website.";
}

/** The message for a shop, as it reads before anybody has changed it. */
export function draftFor(prospect: Prospect, today: DayKey): Draft {
  const script = Object.hasOwn(SCRIPTS, prospect.id) ? SCRIPTS[prospect.id] : undefined;
  const fits =
    script?.calls.length === prospect.testCalls.length &&
    script.calls.every((result, index) => result === prospect.testCalls[index]?.result);
  const { channel, body } =
    script && fits
      ? {
          channel: script.channel,
          body: script.write(inWords(prospect, 0, today), inWords(prospect, 1, today)).join("\n\n"),
        }
      : writeFromNotes(prospect, today);
  return { channel, because: whyThisWay(prospect, channel), body };
}

/**
 * What goes around the message to say who it is from. A caller says so first; a writer signs at the end.
 * Both are empty until a name or an agency has been typed, because a blank to fill in would get copied
 * along with the rest.
 */
export function signatureFor(
  channel: DraftChannel,
  { sender, agency }: AgencyProfile,
): { before: string; after: string } {
  const who = sender.trim();
  const from = agency.trim();
  if (!who && !from) return { before: "", after: "" };
  if (channel === "phone") {
    const hello = who
      ? `Hi, this is ${who}${from && ` from ${from}`}`
      : `Hi, I’m calling from ${from}`;
    // "Brightline Automation Inc." brings its own full stop.
    return { before: `${hello}${hello.endsWith(".") ? "" : "."}\n\n`, after: "" };
  }
  const lines = [who, from].filter(Boolean);
  return {
    before: "",
    after: channel === "email" ? `\n\n${lines.join("\n")}` : `\n${lines.join(", ")}`,
  };
}

/** The whole message, exactly as the screen shows it and the copy button copies it. */
export function composeMessage(channel: DraftChannel, body: string, agency: AgencyProfile): string {
  const { before, after } = signatureFor(channel, agency);
  return before + body + after;
}
