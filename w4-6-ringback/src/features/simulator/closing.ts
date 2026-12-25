import { money, plural } from "@/lib/format";
import { JOB_STATUS_LABEL, TRADE_WORKER } from "@/lib/labels";
import { isRecoveredBooking, type Metrics } from "@/lib/metrics";
import { formatSlot, formatTime } from "@/lib/time";
import type { JobStatus, ResolvedCall, ResolvedJob, Shop, SimRun } from "@/lib/types";

export interface Closing {
  headline: string;
  /** The line on the money, or why there is none. */
  sub: string;
}

export interface ClosingInput {
  run: SimRun;
  /** The call as the log has it now. Null when it is not in the log any more. */
  call: ResolvedCall | null;
  /** The last 30 days, this call included. */
  month: Pick<Metrics, "booked" | "revenue">;
  shop: Pick<Shop, "trade">;
  ownerName: string;
}

/**
 * What the headline says once a call is over. It reads the job as it stands on the board, not as the
 * conversation left it, and only a recovered booking gets to add to the month.
 */
export function closing(input: ClosingInput): Closing {
  const { run, call, month } = input;
  if (!run.job) return withoutJob(input);

  const job = call?.job;
  if (!call || !job) {
    // Cleared from another window of the same demo.
    return { headline: lastWord(run), sub: "It has since been taken off the board." };
  }
  if (isRecoveredBooking(call)) return recovered(input, job);

  if (job.status !== run.job.status) {
    return {
      headline: `${AS_LEFT[run.job.status]}, then moved to ${JOB_STATUS_LABEL[job.status]} on the board.`,
      sub: `The month now stands at ${standing(month)}.`,
    };
  }
  return unrecovered(input, job);
}

/** How the conversation left it, for a job somebody has moved since. */
const AS_LEFT: Record<JobStatus, string> = {
  booked: "Booked by text",
  needs_callback: "Callback promised by text",
  quote_sent: "Quote sent by text",
  lost: "Closed as lost by text",
};

const standing = ({ booked, revenue }: ClosingInput["month"]) =>
  `${plural(booked, "recovered job")} and ${money(revenue)}`;

const unchanged = (month: ClosingInput["month"]) => `The month stays at ${standing(month)}.`;

const lastWord = (run: SimRun) => run.events.at(-1)?.summary ?? "The call is over.";

function recovered({ run, month, shop }: ClosingInput, job: ResolvedJob): Closing {
  const when = job.slot ? ` for ${formatSlot(job.slot, run.missedAt)}` : "";
  // The conversation booked it, or somebody did afterwards from the ticket. Only the first is hands-free.
  const how =
    run.job?.status !== "booked"
      ? "that started as a missed call"
      : run.afterHours
        ? `that was headed for the next ${TRADE_WORKER[shop.trade]} on Google`
        : "without anybody on the crew putting a tool down";
  return {
    headline: `Booked${when}. That makes ${plural(month.booked, "recovered job")} this month.`,
    sub: `That’s ${money(job.value)} ${how}. The last 30 days now stand at ${money(month.revenue)}.`,
  };
}

/** The job is where the conversation left it, and it is not revenue. Says so, and says why. */
function unrecovered({ run, month }: ClosingInput, job: ResolvedJob): Closing {
  switch (job.status) {
    case "booked": {
      const when = job.slot ? ` to ${formatSlot(job.slot, run.missedAt)}` : "";
      const who = job.techName ? ` with ${job.techName}` : "";
      return {
        // "with Owen B." has already ended the sentence.
        headline: `Moved${when}${who}${who.endsWith(".") ? "" : "."} The visit stays on the books.`,
        sub: `This ${money(job.value)} visit was already won, so it isn’t counted. ${unchanged(month)}`,
      };
    }
    case "quote_sent":
      return {
        headline: `Quote sent. ${money(job.value)} is on the board, waiting for a yes.`,
        sub: `Quotes aren’t counted until they book. ${unchanged(month)}`,
      };
    case "needs_callback":
      return {
        headline: `${job.customer} gets a call back${callbackDue(run)}, with the whole story on the ticket.`,
        sub: `It’s on the board under ${JOB_STATUS_LABEL.needs_callback}. Nothing is counted until it’s booked.`,
      };
    case "lost":
      return run.events.some(({ fills }) => fills.inArea === false)
        ? {
            headline: `${job.area} is outside the service area, so this one was turned down by text.`,
            sub: `${job.customer} got a straight answer. If your crew does go there, add ${job.area} in Settings.`,
          }
        : {
            headline: "This one got away. The reason is on the ticket.",
            sub: `Nobody spent the day chasing it, and nothing is counted. ${unchanged(month)}`,
          };
  }
}

/** The engine ends the note on a callback with when it is due. */
function callbackDue(run: SimRun): string {
  const due = /Call by (\d{1,2}:\d{2} [AP]M)\.$/.exec(run.job?.note ?? "")?.[1];
  return due ? ` by ${due}` : "";
}

function withoutJob({ run, month, ownerName }: ClosingInput): Closing {
  switch (run.call.result) {
    case "wrong_number":
      return {
        headline: "Wrong number. Nobody had to call back to find out.",
        sub: `No job, no ticket, only a line in the log. ${unchanged(month)}`,
      };
    case "no_reply": {
      const alert = run.events.find(({ kind }) => kind === "owner_alerted");
      return {
        headline: `${run.call.caller.firstName ?? "The caller"} went quiet, so nothing went on the board.`,
        sub: alert
          ? `RingBack checked in once, then told ${ownerName} at ${formatTime(alert.at)}, who can decide whether to call.`
          : `RingBack checked in once and left it there. ${unchanged(month)}`,
      };
    }
    case "opted_out":
      return {
        headline: "Opted out. This number gets no more texts.",
        sub: `RingBack stops the moment somebody asks. ${unchanged(month)}`,
      };
    default:
      return { headline: lastWord(run), sub: unchanged(month) };
  }
}
