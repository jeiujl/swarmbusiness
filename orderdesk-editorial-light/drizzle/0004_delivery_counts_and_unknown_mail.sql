ALTER TABLE "outbound_messages" DROP CONSTRAINT "outbound_messages_status";--> statement-breakpoint
ALTER TABLE "erp_deliveries" ADD COLUMN "sent" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "outbound_messages" ADD COLUMN "fingerprint" text;--> statement-breakpoint
ALTER TABLE "quote_events" ADD COLUMN "revision" integer;--> statement-breakpoint
ALTER TABLE "outbound_messages" ADD CONSTRAINT "outbound_messages_status" CHECK ("outbound_messages"."status" in ('sending', 'sent', 'unknown', 'failed'));--> statement-breakpoint
UPDATE "erp_deliveries" SET "sent" = "attempts";--> statement-breakpoint
-- What is on file so far said that the ERP had nothing after answers that do not say so, or said nothing about it.
UPDATE "erp_deliveries" SET "unsettled" = true WHERE "status" <> 'delivered' AND ("last_status" = 408 OR "last_status" >= 500);--> statement-breakpoint
UPDATE "erp_deliveries" SET "last_error" = CASE
    WHEN "unsettled" THEN 'Sent ' || CASE "sent" WHEN 1 THEN 'once' WHEN 2 THEN 'twice' ELSE "sent" || ' times' END || ', and '
      || CASE
        WHEN "last_error" LIKE 'The ERP %' THEN CASE WHEN "sent" > 1 THEN 'the last time ' ELSE '' END || rtrim('the' || substr(split_part("last_error", '. ', 1), 4), '.')
        WHEN "last_status" IS NOT NULL THEN 'the last answer we have from the ERP is ' || "last_status"
        ELSE 'we have no answer from the ERP on record'
      END
      || '. We do not know whether it has it. Look for order ' || "quote_id" || ' there.'
    ELSE replace("last_error", 'Not sent, because', 'Not tried again, because')
  END
WHERE "status" = 'failed' AND "sent" > 0
  AND ("unsettled" OR "last_error" LIKE 'Not sent, because%')
  AND coalesce("last_error", '') NOT LIKE 'Sent %';--> statement-breakpoint
UPDATE "outbound_messages" SET "status" = 'unknown' WHERE "status" = 'failed' AND "error" = 'service-unreachable';
