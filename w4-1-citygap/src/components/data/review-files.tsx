import { CircleAlert, FileCheck2, X } from "lucide-react";
import { IconButton } from "@/components/ui";
import type { ImportReview } from "@/lib/data/import";
import { MAX_FILES } from "@/lib/data/import/decode";
import { SCHEMAS } from "@/lib/data/schema";
import * as format from "@/lib/format";

type ReviewedFile = ImportReview["files"][number];

/** What each file turned out to be, or why it cannot be used. */
export function ReviewFiles({
  files,
  unread,
  disabled,
  onRemove,
}: {
  files: ReviewedFile[];
  unread: number;
  disabled: boolean;
  onRemove: (position: number) => void;
}) {
  const refused = files.some((file) => file.refused);
  return (
    <div role={refused ? "alert" : undefined}>
      <ul className="border-t">
        {files.map((file, i) => (
          <li key={file.name} className="flex items-start gap-3 border-b py-3">
            {file.refused ? (
              <CircleAlert size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-danger" />
            ) : (
              <FileCheck2
                size={16}
                strokeWidth={1.6}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-ink-2"
              />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-medium wrap-anywhere">{file.name}</p>
              {file.tables.length > 0 ? <p className="text-ink-2">{contents(file)}</p> : null}
              {file.refused ? (
                <p>
                  <span className="text-danger">{file.refused.message}</span> {file.refused.fix}
                </p>
              ) : null}
              {file.notice ? (
                <p className="mt-0.5 text-caption wrap-anywhere text-ink-2">
                  The file says: “{file.notice}”
                </p>
              ) : null}
            </div>
            <IconButton
              label={`Remove ${file.name}`}
              size="sm"
              disabled={disabled}
              onClick={() => onRemove(i)}
            >
              <X size={14} aria-hidden="true" />
            </IconButton>
          </li>
        ))}
      </ul>
      {unread > 0 ? (
        <p className="mt-2 text-ink-2">
          {format.plural(unread, "more file")} {unread === 1 ? "was" : "were"} not read. CityGap
          reads {format.integer(MAX_FILES)} files at a time.
        </p>
      ) : null}
    </div>
  );
}

/** "12 neighborhoods, 167 businesses and 20 vacant storefronts" */
function contents({ tables }: ReviewedFile): string {
  return format.list(
    tables.map(({ table, rows }) => {
      const { singular, plural } = SCHEMAS[table];
      return format.plural(rows, singular, plural);
    }),
  );
}
