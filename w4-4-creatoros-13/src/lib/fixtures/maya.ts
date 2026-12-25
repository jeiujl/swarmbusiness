import type { CreatorSeed } from "@/lib/workspace/types";

/**
 * Maya is made up. So are her clients, commenters, results and the brands that
 * message her. Every handle ends in ".demo" so none of them can be mistaken for
 * a real account.
 */
export const MAYA: CreatorSeed = {
  id: "maya",
  isDemo: true,
  label: "Maya, AI creator",
  about: "Fictional demo persona. Tests AI tools so small business owners don't have to.",
  creator: { name: "Maya", handle: "maya.ai.demo" },
  transcripts: [
    {
      id: "maya-t1",
      title: "The app that runs your meetings",
      text: "Okay, so this app says it will run your meetings for you. Run them. Like it has a blazer. I gave it five of my calls. Here's the thing. Two summaries were great. One was fine. And two of them invented a deadline that nobody said out loud. I checked the recording. Twice. So if you run a small business and you paste that summary straight to a client, you now have a deadline you didn't agree to. Fact or hype? The notes are a fact. The \"runs your meetings\" part is hype. Use it for the first draft, then read it like your name is on it, because it is. That's tool number 41 I've tested this year, and my laptop would like a nap. Save this before your next call.",
    },
    {
      id: "maya-t2",
      title: "One prompt, one website",
      text: "Okay, so a guy on my feed says he built a whole website with one prompt. One. I tried it. Same prompt, same tool, my coffee, my Tuesday. Here's the thing. I got a homepage in four minutes. It looked good. Then I clicked the contact form and nothing happened. The button was decoration. It took me nineteen more prompts to get a form that actually sends. So, fact or hype? The homepage is a fact. The \"one prompt\" part is hype. If you run a small business, start there, just budget an afternoon, not a coffee break. And click every button before you show anyone. Every button. I'm begging. Save this for when your cousin says he can do it in an hour.",
    },
    {
      id: "maya-t3",
      title: "I let AI write my captions",
      text: "Okay, so I let AI write my captions for a week. Seven captions, zero edits. You could tell. My friend texted me, \"Are you okay? You said the word elevate.\" Here's the thing. The tool isn't bad. It just doesn't know you. So on day eight I gave it three of my old reels and a list of words I'd never say. Night and day. Well, night and a slightly better night. Fact or hype? \"AI can write like you\" is a fact if you do the homework and hype if you don't. Show it your voice first, then let it draft. And read it out loud before you post. If you cringe, cut it. Send this to the friend who says \"game-changer\" out loud.",
    },
  ],
  bio: {
    displayName: "Maya",
    handle: "maya.ai.demo",
    bio: "✨ AI enthusiast ✨ Helping you unlock your potential 🚀 | Content creator | Dreamer | Coffee lover ☕ DM for collabs 💌",
    link: "",
  },
  brief: {
    topic: "the AI planner that fills your whole content calendar",
    claim: "one click gives you a month of posts",
    did: "I ran it for a made-up bakery",
    found: "it wrote 30 posts, and 11 of them were the same tip in a different hat",
    stakes: "your followers can tell when you post filler",
    takeaway: "Use it for the ideas, then write the posts yourself",
  },
  hookCandidates: ["This AI tool will completely change how you plan content"],
  roughDraft:
    "In today's fast-paced world, creating content can feel overwhelming. But what if I told you there's a game-changer? This AI planner doesn't just save time — it unlocks your creativity. Let's delve into how it can elevate your brand with content that is smart, simple, and scalable. I gave it a made-up bakery and got 30 posts in one click — 11 of them were the same tip in a different hat. It's important to note that you should still review each post — your audience deserves authenticity. So don't wait — embark on your content journey today! 🚀",
  roughScript:
    "Hey everyone, welcome back. So today I wanted to talk about something I've been thinking about a lot lately, which is AI content planners. So basically there are a lot of these tools out there right now, and a lot of people have been asking me about them, and I wanted to try one out for myself and see what happened. So what I did was I signed up and I made up a bakery, just a pretend one, because I didn't want to use a real client. And then I clicked the button. It gave me 30 posts. In ten seconds. Which honestly is really fast. But when I actually sat down and read them, 11 of them were the same tip in a different hat. The same tip. Eleven times. So yeah, what I would say is that it's good for ideas, but it's not good for the actual posts, because your followers can tell. So anyway, those are my thoughts on that. Let me know what you think, don't forget to like and follow, and I'll see you in the next one.",
  latestReelId: "maya-t1",
  comments: [
    { id: "maya-c1", author: "northlane.books.demo", text: "Which app was it though? Asking before I paste a whole client call into it", age: "2h", likes: 14 },
    { id: "maya-c2", author: "ruthie.makes.demo", text: "\"Like it has a blazer\" I'm crying 😂", age: "2h", likes: 41 },
    { id: "maya-c3", author: "patel.and.co.demo", text: "So is it worth paying for or nah?", age: "3h", likes: 9 },
    { id: "maya-c4", author: "grantbuilds.demo", text: "Disagree. Mine has never made up a date and I've used it for 6 months.", age: "4h", likes: 6 },
    { id: "maya-c5", author: "wrenandoak.demo", text: "Can you test the one that writes your invoices next? Please", age: "5h", likes: 22 },
    { id: "maya-c6", author: "jo.k.bookkeeping.demo", text: "Did this last week and the client replied asking about the deadline. I wanted to disappear", age: "6h", likes: 33 },
    { id: "maya-c7", author: "fastcash.daily.demo", text: "I made $4,300 in 5 days from home!! Check my page and message me 💰💰", age: "7h", likes: 0 },
    { id: "maya-c8", author: "samir.films.demo", text: "love the content but you talk way too fast", age: "9h", likes: 3 },
    { id: "maya-c9", author: "lina.codes.demo", text: "@tomas.demo this is literally us on Monday", age: "11h", likes: 5 },
    { id: "maya-c10", author: "casa.rivera.demo", text: "Does it work if half the call is in Spanish?", age: "1d", likes: 7 },
  ],
  dms: [
    { id: "maya-d1", from: "hello.fernlight.demo", text: "Hi Maya! We're Fernlight Notes, an AI notetaker. We'd love to send you a free account and partner on a reel. What are your rates?", age: "1h" },
    { id: "maya-d2", from: "orchard.accounting.demo", text: "Do you do consulting? We're a 4 person accounting firm and we want someone to set up AI tools for us. Budget is around $2k.", age: "3h" },
    { id: "maya-d3", from: "dee.on.film.demo", text: "hey what mic do you use? your audio is so clean", age: "5h" },
    { id: "maya-d4", from: "creator.support.team.demo", text: "Dear user, your account will be suspended in 24 hours for a copyright violation. Verify here to keep your account: secure-verify.example", age: "8h" },
    { id: "maya-d5", from: "nadia.starts.demo", text: "just wanted to say your captions reel is the reason I finally posted something after 8 months. thank you", age: "1d" },
  ],
  competitorPosts: [
    {
      id: "maya-p1",
      account: "promptpilot.demo",
      kind: "caption",
      text: "STOP scrolling. These 7 AI tools will replace your entire team this year.\n\n1. The one that writes your emails\n2. The one that edits your videos\n3. The one that builds your website\n4. The one that runs your ads\n5. The one that answers your customers\n6. The one that designs your logo\n7. The one nobody is talking about\n\nComment \"AI\" and I'll send you the full list 👇",
    },
    {
      id: "maya-p2",
      account: "futureproof.fran.demo",
      kind: "caption",
      text: "This AI feels illegal to know 🤯 It builds a full website in 60 seconds and it's FREE. Save this before they start charging. Follow for more AI secrets.",
    },
    {
      id: "maya-p3",
      account: "the.lazy.founder.demo",
      kind: "transcript",
      text: "I automated my entire business in one weekend and I'm never going back. Here are the 5 tools I used. Number one, this handles all my email. Number two, this handles all my content. Number three, this handles all my scheduling. Number four, this handles all my invoices. And number five is a total game-changer. Comment AUTO and I'll send you the links.",
    },
    {
      id: "maya-p4",
      account: "ai.with.theo.demo",
      kind: "caption",
      text: "Chatbots are dead. Here's what the top 1% are using instead 👀\n\nThis new tool writes better, thinks faster, and never sleeps. If you're not using it by now you're already behind.\n\nLink in bio for the full guide.",
    },
  ],
  cta: { goal: "save", offer: "" },
  calendar: { weeks: 2, postsPerWeek: 4, focus: "trust" },
};
