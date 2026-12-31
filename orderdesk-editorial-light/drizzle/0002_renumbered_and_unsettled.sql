ALTER TABLE "erp_deliveries" ADD COLUMN "unsettled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "quote_revisions" ADD COLUMN "former_ids" text[];