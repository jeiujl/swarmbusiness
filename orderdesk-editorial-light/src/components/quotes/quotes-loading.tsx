import { Unread } from "@/components/inbox/words";
import { Button, Page, Skeleton } from "@/components/ui";

/** The ledger before it is read, at the size it will have. */
export const QuotesLoading = () => (
  <Page
    title="Quotes"
    description={
      <>
        <span className="block text-heading font-medium">
          <Unread>4 quotes approved and not sent, worth $12,500.00.</Unread>
        </span>
        <span className="mt-1 block">
          <Unread>
            9 quotes worth $25,000.00 wait for an answer, and 3 run out within a week. 4 orders won have no ERP file yet.
          </Unread>
        </span>
        <span className="sr-only">Reading the quotes</span>
      </>
    }
    actions={
      <>
        <Button disabled>Branding</Button>
        <Button disabled>Save as CSV</Button>
      </>
    }
  >
    <div aria-hidden="true">
      <div className="flex justify-between gap-5 max-sm:flex-col max-sm:gap-3">
        <Skeleton className="h-9 w-full max-w-lg touch:h-10" />
        <Skeleton className="h-9 w-80 max-sm:w-full touch:h-10" />
      </div>
      <Skeleton className="mt-3 h-8 w-full max-w-2xl touch:h-10" />
      <div className="mt-11 divide-y divide-line border-y border-line">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="flex h-14 items-center gap-6 px-2">
            <Skeleton className="size-4" />
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-4 flex-1" />
            <Skeleton className="h-4 w-24 max-md:hidden" />
            <Skeleton className="h-4 w-24" />
          </div>
        ))}
      </div>
    </div>
  </Page>
);
