ALTER TABLE "outbound_messages" DROP CONSTRAINT "outbound_messages_status";--> statement-breakpoint
ALTER TABLE "erp_deliveries" ADD COLUMN "sent" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "outbound_messages" ADD COLUMN "fingerprint" text;--> statement-breakpoint
ALTER TABLE "outbound_messages" ADD CONSTRAINT "outbound_messages_status" CHECK ("outbound_messages"."status" in ('sending', 'sent', 'unknown', 'failed'));--> statement-breakpoint
UPDATE "erp_deliveries" SET "sent" = "attempts";--> statement-breakpoint
-- What is on file so far said that the ERP had nothing after answers that do not say so.
UPDATE "erp_deliveries" SET "unsettled" = true WHERE "status" <> 'delivered' AND ("last_status" = 408 OR "last_status" >= 500);--> statement-breakpoint
UPDATE "erp_deliveries" SET "last_error" = CASE
    WHEN "unsettled" THEN 'Sent ' || CASE "sent" WHEN 1 THEN 'once' WHEN 2 THEN 'twice' ELSE "sent" || ' times' END
      || ', and the last answer we have from the ERP is ' || "last_status" || '. We do not know whether it has it. Look for order ' || "quote_id" || ' there.'
    ELSE replace("last_error", 'Not sent, because', 'Not tried again, because')
  END
WHERE "status" = 'failed' AND "sent" > 0 AND "last_error" LIKE 'Not sent, because%' AND ("last_status" IS NOT NULL OR NOT "unsettled");--> statement-breakpoint
UPDATE "outbound_messages" SET "status" = 'unknown' WHERE "status" = 'failed' AND "error" = 'service-unreachable';
