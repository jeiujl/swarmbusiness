# The 60-second demo

For a cold call to the owner of a plumbing or HVAC shop. You talk, the call plays underneath, and the job
is on the board before you have finished. Read it out loud twice before you use it.

Everything on the screen is simulated. If they ask, say so: a made-up shop, made-up callers, no real texts.

## Before you dial

1. `npm run build`, then `npm start`, and open http://localhost:3000. Close other tabs.
2. Pick the shop that matches theirs at the top of the screen: **Northline** for a plumber, **Summit Air**
   for HVAC, **Redcedar** for a roofer. A link can do it for you: `/?shop=summit`.
3. Open the menu beside the clock and choose **Reset demo**, so the month starts at 31 jobs again.
4. Leave the simulator open on its first call and the speed at 1x. Share your screen when they say yes to
   a look, or text them the link while you talk.

## Plumbing: a burst pipe at 7:42 PM

| Clock | On the screen                                                             | Say                                                                                                                   |
| ----- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| 0:00  | The headline: it's 7:42 PM. Press **Simulate missed call** as you finish. | "It's 7:42 at night. A homeowner with a burst pipe calls your shop, and nobody answers."                              |
| 0:07  | The phone rings out. The counter starts.                                  | "That's a $650 emergency job going to the next plumber on Google. Watch the clock."                                   |
| 0:18  | The first text goes out. The counter stops at 8.0 seconds.                | "Eight seconds. They have a text from your shop."                                                                     |
| 0:23  | "Pipe burst". The red Emergency flag. The owner is alerted.               | "They wrote _burst_, so it's flagged, and your phone buzzes. It gets them to shut the water off, the way you would."  |
| 0:34  | Shutoff, address and access fill in on the work order.                    | "It takes the address, checks you cover it, and asks if someone's home."                                              |
| 0:42  | Two times are offered. 8:30 PM is picked. The BOOKED stamp.               | "Two times your on-call plumber is really free. They take 8:30, and it's booked."                                     |
| 0:49  | The ticket is on the board. The headline says 32.                         | "This shop got back 31 jobs like that in 30 days, a bit over seventeen thousand dollars. You just watched number 32." |
| 0:57  | Stop talking.                                                             | "Who picks up your phone after six?"                                                                                  |

If they stop you, press **Pause**. The call waits.

## HVAC: no heat with a baby at home

Switch to Summit Air. From May to September the first call is a broken air conditioner instead.

- "It's 8:12 at night. The furnace has quit, it's 14 degrees inside, and they have a three-month-old. They
  call your shop, and nobody answers."
- "That's a $425 repair going to whoever picks up. Watch the clock." Then, when the text goes out: "Seven
  seconds."
- "It keeps the family safe first, then finds out what the thermostat says and whether the breaker
  tripped. You'd ask the same two things."
- "Nine o'clock tonight, Tomasz, booked. This shop got back 24 jobs in 30 days. That was number 25."
- "What happens to your calls after six?"

## What they say next

| They say                         | You say                                                                                                                          | Show                                                   |
| -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| "Is this real?"                  | "The shop and the callers are made up, and no texts are going out. How it behaves is the real thing. Pick another call and see." | Any call in the list                                   |
| "I've got an answering service." | "Do they book the job, or take a message? This books it, and it hands you the ones that need you."                               | The board                                              |
| "People hate robots."            | "It says what it is when they ask, and the moment somebody wants a person, it hands them to you."                                | The call "Wants a real person"                         |
| "I don't miss that many."        | "Could be. Call your own shop tonight at seven and see what happens."                                                            | Revenue, "When calls get missed"                       |
| "What if they're just shopping?" | "Then they get a price range you set, and an offer to come out. No made-up numbers."                                             | The call "Price shopper, slow drain", then Settings    |
| "My prices are different."       | "What do you get for a burst pipe?" Type it in while they watch.                                                                 | Settings, Job values. The board and the revenue follow |
| "Just send me an email."         | "Sure. I'll send you the page this shop would get every month."                                                                  | Report                                                 |

## Between calls

Menu beside the clock, **Reset demo**. It clears the simulated calls, the board changes and the settings
you typed in for the last one.
