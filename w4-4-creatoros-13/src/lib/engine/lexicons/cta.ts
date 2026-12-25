/** What a call to action is made of, and what gives a bolted-on one away. Lower case, straight apostrophes. */

const words = (text: string): ReadonlySet<string> => new Set(text.split(/\s+/).filter(Boolean));

/** Lines that could end any video ever made. */
export const STOCK_ASKS: readonly RegExp[] = [
  /\b(?:don't|do not) forget to\b/,
  /\bmake sure (?:to|you)\b/,
  /\bbe sure to\b/,
  /\b(?:like|comment|share|save) (?:and|&|or) (?:like|comment|share|save|follow|subscribe)\b/,
  /\blike,? (?:comment|share|save|follow)\b/,
  /\bfor more (?:tips|content|videos|like this|info|information|details|updates)?\b/,
  /\bif you (?:liked|enjoyed|found|like|want) (?:this|more|that)\b/,
  /\blet me know (?:what you think|your thoughts|in the comments|below)\b/,
  /\bcomments? below\b/,
  /\bsmash (?:that|the)\b/,
  /\bhit (?:that|the) (?:like|follow|subscribe|save|bell)\b/,
  /\bdouble tap\b/,
  /\bdrop a\b/,
  /\bturn on (?:post )?notifications\b/,
  /\bsee you in the next\b/,
  /\btag (?:a friend|someone)\b/,
  /\bshare (?:this )?with (?:a friend|someone who|your friends)\b/,
  /\bsave (?:this )?(?:for later|post)\b/,
  /\bstay tuned\b/,
];

/** Turning into an advert: the voice changes and people leave. */
export const SELLING = words(`
  exclusive limited offer discount deal sale buy purchase order enrol enroll masterclass webinar guaranteed guarantee
  opportunity hurry bonus premium transform unlock spots spaces sold deadline expires sign-up checkout upgrade
`);

/** Being something, not doing something: "if you run a small business" is who they are, not a thing that happens to them. */
export const STATE_VERBS = words(`
  run own work teach sell live rent have are be want need like love hate know think feel can could will would should might
  may must understand believe prefer mean seem deserve wish hope enjoy care matter belong exist earn manage freelance
`);

/** Verbs too empty to hang an ask on. */
export const EMPTY_VERBS = words(`do go get be have make take let see say tell ask put come give keep use need want try start stop think know feel look seem mean help show call`);

/** How people hand you something with a number in it. */
export const HANDED = "gave|offered|promised|sold|sent|wrote|generated|made|built|designed|drew|handed|showed|spat out|came up with|churned out";

export const TIMES =
  /\b(?:(at|by) ((?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d{1,2}(?::\d{2})?)(?: o'clock)?(?: in the (?:morning|night|afternoon|evening)| at night)?(?:am|pm)?)|(?:on|by|this|next|before|every) ((?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)(?: (?:morning|night|evening|afternoon))?)|(tonight|bedtime|the school run|the weekend))\b/i;

/** Words in an ask that pick nothing up from the content. */
export const ASK_GLUE = words(`
  save send tell follow tap link bio message share this next time now again want them me you someone somebody somebody's know
  they before after when while then here there still already about just please first last day night moment one ones thing
  honest happens worst best ever gave give offers offer going today later watching people person friend i'm i'll you'll
  you've they're who's think thinking thought thoughts forget forgot see look looking wanted something anything really
  wish thank yourself need keep out habit after bring brings
`);
