CREATE TABLE "api_keys" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"name" text NOT NULL,
	"prefix" text NOT NULL,
	"hash" text NOT NULL,
	"scopes" text[] NOT NULL,
	"person_id" text,
	"created_by" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp (3) with time zone,
	"expires_at" timestamp (3) with time zone,
	"revoked_at" timestamp (3) with time zone,
	CONSTRAINT "api_keys_hash_unique" UNIQUE("hash"),
	CONSTRAINT "api_keys_hash_length" CHECK (char_length("api_keys"."hash") = 64),
	CONSTRAINT "api_keys_scopes" CHECK (cardinality("api_keys"."scopes") > 0 and "api_keys"."scopes" <@ array['read', 'write', 'admin']::text[])
);
--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "audit_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"organization_id" text NOT NULL,
	"at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"action" text NOT NULL,
	"target_type" text NOT NULL,
	"target_id" text NOT NULL,
	"by" text NOT NULL,
	"key_id" text,
	"request_id" text,
	"detail" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "customer_contacts" (
	"organization_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"position" smallint NOT NULL,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"phone" text NOT NULL,
	CONSTRAINT "customer_contacts_organization_id_customer_id_position_pk" PRIMARY KEY("organization_id","customer_id","position")
);
--> statement-breakpoint
CREATE TABLE "customer_domains" (
	"organization_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"domain" text NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "customer_domains_organization_id_customer_id_domain_pk" PRIMARY KEY("organization_id","customer_id","domain"),
	CONSTRAINT "customer_domains_lower_case" CHECK ("customer_domains"."domain" = lower("customer_domains"."domain"))
);
--> statement-breakpoint
CREATE TABLE "customer_flags" (
	"organization_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"kind" text NOT NULL,
	"note" text NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "customer_flags_organization_id_customer_id_kind_pk" PRIMARY KEY("organization_id","customer_id","kind"),
	CONSTRAINT "customer_flags_kind" CHECK ("customer_flags"."kind" in ('credit-hold', 'po-required', 'ship-complete'))
);
--> statement-breakpoint
CREATE TABLE "customer_prices" (
	"organization_id" text NOT NULL,
	"customer_id" text NOT NULL,
	"item_id" text NOT NULL,
	"price" numeric(14, 4) NOT NULL,
	"invoiced_on" date NOT NULL,
	CONSTRAINT "customer_prices_organization_id_customer_id_item_id_pk" PRIMARY KEY("organization_id","customer_id","item_id"),
	CONSTRAINT "customer_prices_price" CHECK ("customer_prices"."price" >= 0)
);
--> statement-breakpoint
CREATE TABLE "customers" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"trade" text NOT NULL,
	"tier" text NOT NULL,
	"branch" text NOT NULL,
	"terms" text NOT NULL,
	"tax_exempt" boolean NOT NULL,
	"address" text[] NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "customers_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "customers_tier" CHECK ("customers"."tier" in ('key', 'contract', 'standard', 'counter')),
	CONSTRAINT "customers_branch" CHECK ("customers"."branch" in ('RFD', 'MSN', 'DBQ'))
);
--> statement-breakpoint
CREATE TABLE "documents" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"origin" text NOT NULL,
	"channel" text NOT NULL,
	"title" text NOT NULL,
	"from_name" text,
	"from_email" text,
	"received_at" timestamp (3) with time zone NOT NULL,
	"text" text NOT NULL,
	"attachment_name" text,
	"attachment_kind" text,
	"attachment_cover" text,
	"message_id" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "documents_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "documents_origin" CHECK ("documents"."origin" in ('rfq', 'paste', 'file')),
	CONSTRAINT "documents_channel" CHECK ("documents"."channel" in ('email', 'pdf', 'text')),
	CONSTRAINT "documents_attachment_kind" CHECK ("documents"."attachment_kind" in ('scan', 'digital')),
	CONSTRAINT "documents_attachment_complete" CHECK (("documents"."attachment_name" is null) = ("documents"."attachment_kind" is null))
);
--> statement-breakpoint
CREATE TABLE "erp_deliveries" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"quote_id" text NOT NULL,
	"revision" integer NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"body" text NOT NULL,
	"released_by" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_attempt_at" timestamp (3) with time zone,
	"last_status" integer,
	"last_error" text,
	"reference" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"delivered_at" timestamp (3) with time zone,
	CONSTRAINT "erp_deliveries_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "erp_deliveries_revision_unique" UNIQUE("organization_id","quote_id","revision"),
	CONSTRAINT "erp_deliveries_status" CHECK ("erp_deliveries"."status" in ('pending', 'delivered', 'failed')),
	CONSTRAINT "erp_deliveries_delivered" CHECK (("erp_deliveries"."status" = 'delivered') = ("erp_deliveries"."delivered_at" is not null)),
	CONSTRAINT "erp_deliveries_due" CHECK (("erp_deliveries"."status" = 'pending') = ("erp_deliveries"."next_attempt_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "idempotency_keys" (
	"organization_id" text NOT NULL,
	"key" text NOT NULL,
	"fingerprint" text NOT NULL,
	"status" integer,
	"body" text,
	"headers" jsonb,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp (3) with time zone NOT NULL,
	CONSTRAINT "idempotency_keys_organization_id_key_pk" PRIMARY KEY("organization_id","key")
);
--> statement-breakpoint
CREATE TABLE "inbound_addresses" (
	"address" text PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inbound_addresses_lower_case" CHECK ("inbound_addresses"."address" = lower("inbound_addresses"."address"))
);
--> statement-breakpoint
CREATE TABLE "inbound_messages" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"provider_id" text NOT NULL,
	"from_address" text NOT NULL,
	"sender_verified" boolean,
	"subject" text NOT NULL,
	"unread" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"received_at" timestamp (3) with time zone NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "inbound_messages_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "inbound_messages_provider_unique" UNIQUE("organization_id","provider_id")
);
--> statement-breakpoint
CREATE TABLE "item_cross_references" (
	"organization_id" text NOT NULL,
	"item_id" text NOT NULL,
	"position" smallint NOT NULL,
	"brand" text NOT NULL,
	"mpn" text NOT NULL,
	CONSTRAINT "item_cross_references_organization_id_item_id_position_pk" PRIMARY KEY("organization_id","item_id","position")
);
--> statement-breakpoint
CREATE TABLE "item_stock" (
	"organization_id" text NOT NULL,
	"item_id" text NOT NULL,
	"branch" text NOT NULL,
	"on_hand" integer NOT NULL,
	CONSTRAINT "item_stock_organization_id_item_id_branch_pk" PRIMARY KEY("organization_id","item_id","branch"),
	CONSTRAINT "item_stock_branch" CHECK ("item_stock"."branch" in ('RFD', 'MSN', 'DBQ')),
	CONSTRAINT "item_stock_on_hand" CHECK ("item_stock"."on_hand" >= 0)
);
--> statement-breakpoint
CREATE TABLE "item_substitutes" (
	"organization_id" text NOT NULL,
	"item_id" text NOT NULL,
	"substitute_id" text NOT NULL,
	"grade" text NOT NULL,
	"note" text NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "item_substitutes_organization_id_item_id_substitute_id_pk" PRIMARY KEY("organization_id","item_id","substitute_id"),
	CONSTRAINT "item_substitutes_grade" CHECK ("item_substitutes"."grade" in ('direct', 'equivalent', 'upgrade')),
	CONSTRAINT "item_substitutes_not_itself" CHECK ("item_substitutes"."item_id" <> "item_substitutes"."substitute_id")
);
--> statement-breakpoint
CREATE TABLE "items" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"mpn" text NOT NULL,
	"brand" text NOT NULL,
	"description" text NOT NULL,
	"kind" text NOT NULL,
	"category" text NOT NULL,
	"attrs" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"uom" text NOT NULL,
	"pack_qty" numeric(12, 3),
	"pack_unit" text,
	"pack_label" text,
	"cost" numeric(14, 4) NOT NULL,
	"list" numeric(14, 4) NOT NULL,
	"lead_days" integer NOT NULL,
	"aliases" text[] DEFAULT '{}'::text[] NOT NULL,
	"compliance" text,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "items_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "items_category" CHECK ("items"."category" in ('breakers', 'wire', 'conduit', 'boxes', 'devices', 'fuses', 'motor-control', 'lighting', 'disconnects', 'capacitors', 'hvac-motors', 'thermostats', 'refrigerant', 'copper', 'filters', 'hvac-parts', 'bearings', 'belts', 'valves', 'fasteners', 'mro')),
	CONSTRAINT "items_uom" CHECK ("items"."uom" in ('EA', 'FT', 'RL', 'BX', 'PK', 'CS', 'CYL', 'BG', 'PR', 'LB')),
	CONSTRAINT "items_compliance" CHECK ("items"."compliance" in ('epa-608', 'hazmat-ground')),
	CONSTRAINT "items_amounts" CHECK ("items"."cost" > 0 and "items"."list" >= 0 and "items"."lead_days" >= 0),
	CONSTRAINT "items_pack_unit" CHECK ("items"."pack_unit" in ('FT', 'EA')),
	CONSTRAINT "items_pack_complete" CHECK (("items"."pack_qty" is null) = ("items"."pack_unit" is null) and ("items"."pack_qty" is null) = ("items"."pack_label" is null) and coalesce("items"."pack_qty", 1) > 0)
);
--> statement-breakpoint
CREATE TABLE "margin_rules" (
	"organization_id" text NOT NULL,
	"category" text NOT NULL,
	"tier" text NOT NULL,
	"target" numeric(5, 4) NOT NULL,
	"floor" numeric(5, 4) NOT NULL,
	CONSTRAINT "margin_rules_organization_id_category_tier_pk" PRIMARY KEY("organization_id","category","tier"),
	CONSTRAINT "margin_rules_category" CHECK ("margin_rules"."category" in ('breakers', 'wire', 'conduit', 'boxes', 'devices', 'fuses', 'motor-control', 'lighting', 'disconnects', 'capacitors', 'hvac-motors', 'thermostats', 'refrigerant', 'copper', 'filters', 'hvac-parts', 'bearings', 'belts', 'valves', 'fasteners', 'mro')),
	CONSTRAINT "margin_rules_tier" CHECK ("margin_rules"."tier" in ('key', 'contract', 'standard', 'counter')),
	CONSTRAINT "margin_rules_range" CHECK ("margin_rules"."target" >= 0 and "margin_rules"."target" < 1 and "margin_rules"."floor" >= 0 and "margin_rules"."floor" < 1)
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"document_id" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"customer_id" text,
	"customer_chosen" boolean DEFAULT false NOT NULL,
	"result" jsonb NOT NULL,
	"desk_version" integer DEFAULT 1 NOT NULL,
	"decisions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"snapshot" jsonb,
	"seconds" double precision DEFAULT 0 NOT NULL,
	"active_at" timestamp (3) with time zone,
	"touches" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "orders_document_unique" UNIQUE("organization_id","document_id"),
	CONSTRAINT "orders_status" CHECK ("orders"."status" in ('open', 'approved')),
	CONSTRAINT "orders_approved_is_frozen" CHECK (("orders"."status" = 'approved') = ("orders"."snapshot" is not null))
);
--> statement-breakpoint
CREATE TABLE "organizations" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"brand" jsonb NOT NULL,
	"next_quote_number" integer DEFAULT 10432 NOT NULL,
	"desk_version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organizations_quote_number_positive" CHECK ("organizations"."next_quote_number" > 0)
);
--> statement-breakpoint
CREATE TABLE "outbound_messages" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"quote_id" text NOT NULL,
	"revision" integer NOT NULL,
	"status" text DEFAULT 'sending' NOT NULL,
	"provider_id" text,
	"to_addresses" text[] NOT NULL,
	"subject" text NOT NULL,
	"sent_by" text NOT NULL,
	"error" text,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	"sent_at" timestamp (3) with time zone,
	CONSTRAINT "outbound_messages_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "outbound_messages_status" CHECK ("outbound_messages"."status" in ('sending', 'sent', 'failed')),
	CONSTRAINT "outbound_messages_sent" CHECK (("outbound_messages"."status" = 'sent') = ("outbound_messages"."sent_at" is not null))
);
--> statement-breakpoint
CREATE TABLE "people" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"name" text NOT NULL,
	"role" text NOT NULL,
	"title" text NOT NULL,
	"branch" text NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "people_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "people_role" CHECK ("people"."role" in ('rep', 'manager')),
	CONSTRAINT "people_branch" CHECK ("people"."branch" in ('RFD', 'MSN', 'DBQ'))
);
--> statement-breakpoint
CREATE TABLE "price_exceptions" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"order_id" text NOT NULL,
	"line_id" text NOT NULL,
	"price" numeric(14, 4) NOT NULL,
	"reason" text NOT NULL,
	"asked_by" text NOT NULL,
	"asked_at" timestamp (3) with time zone NOT NULL,
	"status" text NOT NULL,
	"decided_by" text,
	"decided_at" timestamp (3) with time zone,
	"granted" numeric(14, 4),
	"note" text,
	"superseded_at" timestamp (3) with time zone,
	CONSTRAINT "price_exceptions_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "price_exceptions_status" CHECK ("price_exceptions"."status" in ('waiting', 'approved', 'declined')),
	CONSTRAINT "price_exceptions_answered" CHECK (("price_exceptions"."status" = 'waiting') = ("price_exceptions"."decided_at" is null) and ("price_exceptions"."decided_at" is null) = ("price_exceptions"."decided_by" is null)),
	CONSTRAINT "price_exceptions_price" CHECK ("price_exceptions"."price" > 0 and coalesce("price_exceptions"."granted", 1) > 0)
);
--> statement-breakpoint
CREATE TABLE "quote_events" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "quote_events_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"organization_id" text NOT NULL,
	"quote_id" text NOT NULL,
	"kind" text NOT NULL,
	"at" timestamp (3) with time zone NOT NULL,
	"by" text NOT NULL,
	"note" text,
	CONSTRAINT "quote_events_kind" CHECK ("quote_events"."kind" in ('approved', 'revised', 'sent', 'won', 'lost', 'released'))
);
--> statement-breakpoint
CREATE TABLE "quote_lines" (
	"organization_id" text NOT NULL,
	"quote_id" text NOT NULL,
	"revision" integer NOT NULL,
	"position" integer NOT NULL,
	"item_id" text NOT NULL,
	"mpn" text NOT NULL,
	"brand" text NOT NULL,
	"description" text NOT NULL,
	"as_written" text NOT NULL,
	"qty" numeric(12, 3) NOT NULL,
	"uom" text NOT NULL,
	"unit_price" numeric(14, 4) NOT NULL,
	"extended" numeric(14, 4) NOT NULL,
	"cost" numeric(14, 4) NOT NULL,
	"margin_pct" double precision NOT NULL,
	"recovered" numeric(14, 4) NOT NULL,
	"recovered_from" text,
	"exception_reason" text,
	"exception_approved_by" text,
	"vendor" text,
	"floor_pct" numeric(5, 4),
	"category" text,
	"availability" text NOT NULL,
	"substitution_kind" text,
	"substitution_note" text,
	"compliance" text,
	CONSTRAINT "quote_lines_organization_id_quote_id_revision_position_pk" PRIMARY KEY("organization_id","quote_id","revision","position"),
	CONSTRAINT "quote_lines_uom" CHECK ("quote_lines"."uom" in ('EA', 'FT', 'RL', 'BX', 'PK', 'CS', 'CYL', 'BG', 'PR', 'LB')),
	CONSTRAINT "quote_lines_category" CHECK ("quote_lines"."category" in ('breakers', 'wire', 'conduit', 'boxes', 'devices', 'fuses', 'motor-control', 'lighting', 'disconnects', 'capacitors', 'hvac-motors', 'thermostats', 'refrigerant', 'copper', 'filters', 'hvac-parts', 'bearings', 'belts', 'valves', 'fasteners', 'mro')),
	CONSTRAINT "quote_lines_recovered_from" CHECK ("quote_lines"."recovered_from" in ('requested', 'last-paid', 'tier')),
	CONSTRAINT "quote_lines_substitution" CHECK ("quote_lines"."substitution_kind" in ('stand-in', 'cross-reference')),
	CONSTRAINT "quote_lines_compliance" CHECK ("quote_lines"."compliance" in ('epa-608', 'hazmat-ground')),
	CONSTRAINT "quote_lines_qty" CHECK ("quote_lines"."qty" > 0)
);
--> statement-breakpoint
CREATE TABLE "quote_revisions" (
	"organization_id" text NOT NULL,
	"quote_id" text NOT NULL,
	"revision" integer NOT NULL,
	"rfq_id" text,
	"source_title" text NOT NULL,
	"channel" text NOT NULL,
	"received_at" timestamp (3) with time zone NOT NULL,
	"created_at" timestamp (3) with time zone NOT NULL,
	"valid_until" timestamp (3) with time zone NOT NULL,
	"customer_id" text,
	"customer_name" text NOT NULL,
	"customer_address" text[] NOT NULL,
	"customer_terms" text NOT NULL,
	"customer_tier" text NOT NULL,
	"contact" text,
	"po" text,
	"job" text,
	"need_by" date,
	"rush" boolean NOT NULL,
	"delivery" text NOT NULL,
	"ship_to" text,
	"branch" text NOT NULL,
	"not_quoted" jsonb NOT NULL,
	"notices" jsonb NOT NULL,
	"line_count" integer NOT NULL,
	"subtotal" numeric(14, 4) NOT NULL,
	"cost" numeric(14, 4) NOT NULL,
	"margin_pct" double precision NOT NULL,
	"freight" numeric(14, 4) NOT NULL,
	"freight_label" text NOT NULL,
	"tax" numeric(14, 4) NOT NULL,
	"total" numeric(14, 4) NOT NULL,
	"recovered" numeric(14, 4) NOT NULL,
	"approved_by" text NOT NULL,
	"handling_seconds" double precision NOT NULL,
	"touches" integer NOT NULL,
	CONSTRAINT "quote_revisions_organization_id_quote_id_revision_pk" PRIMARY KEY("organization_id","quote_id","revision"),
	CONSTRAINT "quote_revisions_channel" CHECK ("quote_revisions"."channel" in ('email', 'pdf', 'text')),
	CONSTRAINT "quote_revisions_tier" CHECK ("quote_revisions"."customer_tier" in ('key', 'contract', 'standard', 'counter')),
	CONSTRAINT "quote_revisions_delivery" CHECK ("quote_revisions"."delivery" in ('delivery', 'will-call')),
	CONSTRAINT "quote_revisions_branch" CHECK ("quote_revisions"."branch" in ('RFD', 'MSN', 'DBQ'))
);
--> statement-breakpoint
CREATE TABLE "quotes" (
	"organization_id" text NOT NULL,
	"id" text NOT NULL,
	"order_id" text,
	"revision" integer NOT NULL,
	"status" text NOT NULL,
	"filed_at" timestamp (3) with time zone NOT NULL,
	"valid_until" timestamp (3) with time zone NOT NULL,
	CONSTRAINT "quotes_organization_id_id_pk" PRIMARY KEY("organization_id","id"),
	CONSTRAINT "quotes_order_unique" UNIQUE("organization_id","order_id"),
	CONSTRAINT "quotes_status" CHECK ("quotes"."status" in ('open', 'sent', 'won', 'lost')),
	CONSTRAINT "quotes_revision" CHECK ("quotes"."revision" > 0)
);
--> statement-breakpoint
CREATE TABLE "rate_limits" (
	"bucket" text PRIMARY KEY NOT NULL,
	"window_start" timestamp (3) with time zone NOT NULL,
	"used" integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "api_keys" ADD CONSTRAINT "api_keys_person_fk" FOREIGN KEY ("organization_id","person_id") REFERENCES "public"."people"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_contacts" ADD CONSTRAINT "customer_contacts_customer_fk" FOREIGN KEY ("organization_id","customer_id") REFERENCES "public"."customers"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_domains" ADD CONSTRAINT "customer_domains_customer_fk" FOREIGN KEY ("organization_id","customer_id") REFERENCES "public"."customers"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_flags" ADD CONSTRAINT "customer_flags_customer_fk" FOREIGN KEY ("organization_id","customer_id") REFERENCES "public"."customers"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_prices" ADD CONSTRAINT "customer_prices_customer_fk" FOREIGN KEY ("organization_id","customer_id") REFERENCES "public"."customers"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customer_prices" ADD CONSTRAINT "customer_prices_item_fk" FOREIGN KEY ("organization_id","item_id") REFERENCES "public"."items"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "customers" ADD CONSTRAINT "customers_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documents" ADD CONSTRAINT "documents_message_fk" FOREIGN KEY ("organization_id","message_id") REFERENCES "public"."inbound_messages"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_deliveries" ADD CONSTRAINT "erp_deliveries_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "erp_deliveries" ADD CONSTRAINT "erp_deliveries_revision_fk" FOREIGN KEY ("organization_id","quote_id","revision") REFERENCES "public"."quote_revisions"("organization_id","quote_id","revision") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "idempotency_keys" ADD CONSTRAINT "idempotency_keys_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbound_addresses" ADD CONSTRAINT "inbound_addresses_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbound_messages" ADD CONSTRAINT "inbound_messages_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_cross_references" ADD CONSTRAINT "item_cross_references_item_fk" FOREIGN KEY ("organization_id","item_id") REFERENCES "public"."items"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_stock" ADD CONSTRAINT "item_stock_item_fk" FOREIGN KEY ("organization_id","item_id") REFERENCES "public"."items"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_substitutes" ADD CONSTRAINT "item_substitutes_item_fk" FOREIGN KEY ("organization_id","item_id") REFERENCES "public"."items"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "item_substitutes" ADD CONSTRAINT "item_substitutes_substitute_fk" FOREIGN KEY ("organization_id","substitute_id") REFERENCES "public"."items"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "items" ADD CONSTRAINT "items_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "margin_rules" ADD CONSTRAINT "margin_rules_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_document_fk" FOREIGN KEY ("organization_id","document_id") REFERENCES "public"."documents"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_customer_fk" FOREIGN KEY ("organization_id","customer_id") REFERENCES "public"."customers"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbound_messages" ADD CONSTRAINT "outbound_messages_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "outbound_messages" ADD CONSTRAINT "outbound_messages_revision_fk" FOREIGN KEY ("organization_id","quote_id","revision") REFERENCES "public"."quote_revisions"("organization_id","quote_id","revision") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "people" ADD CONSTRAINT "people_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_exceptions" ADD CONSTRAINT "price_exceptions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "price_exceptions" ADD CONSTRAINT "price_exceptions_order_fk" FOREIGN KEY ("organization_id","order_id") REFERENCES "public"."orders"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_events" ADD CONSTRAINT "quote_events_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_events" ADD CONSTRAINT "quote_events_quote_fk" FOREIGN KEY ("organization_id","quote_id") REFERENCES "public"."quotes"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_lines" ADD CONSTRAINT "quote_lines_revision_fk" FOREIGN KEY ("organization_id","quote_id","revision") REFERENCES "public"."quote_revisions"("organization_id","quote_id","revision") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_revisions" ADD CONSTRAINT "quote_revisions_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_revisions" ADD CONSTRAINT "quote_revisions_quote_fk" FOREIGN KEY ("organization_id","quote_id") REFERENCES "public"."quotes"("organization_id","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quote_revisions" ADD CONSTRAINT "quote_revisions_customer_fk" FOREIGN KEY ("organization_id","customer_id") REFERENCES "public"."customers"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quotes" ADD CONSTRAINT "quotes_order_fk" FOREIGN KEY ("organization_id","order_id") REFERENCES "public"."orders"("organization_id","id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "api_keys_organization_idx" ON "api_keys" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "audit_log_recent_idx" ON "audit_log" USING btree ("organization_id","id");--> statement-breakpoint
CREATE INDEX "audit_log_target_idx" ON "audit_log" USING btree ("organization_id","target_id","id");--> statement-breakpoint
CREATE INDEX "customer_prices_item_idx" ON "customer_prices" USING btree ("organization_id","item_id");--> statement-breakpoint
CREATE INDEX "documents_received_idx" ON "documents" USING btree ("organization_id","received_at","id");--> statement-breakpoint
CREATE INDEX "documents_message_idx" ON "documents" USING btree ("organization_id","message_id");--> statement-breakpoint
CREATE INDEX "erp_deliveries_due_idx" ON "erp_deliveries" USING btree ("next_attempt_at") WHERE "erp_deliveries"."status" = 'pending';--> statement-breakpoint
CREATE INDEX "idempotency_keys_expiry_idx" ON "idempotency_keys" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "inbound_addresses_organization_idx" ON "inbound_addresses" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "item_substitutes_substitute_idx" ON "item_substitutes" USING btree ("organization_id","substitute_id");--> statement-breakpoint
CREATE INDEX "items_category_idx" ON "items" USING btree ("organization_id","category","id");--> statement-breakpoint
CREATE INDEX "orders_customer_idx" ON "orders" USING btree ("organization_id","customer_id");--> statement-breakpoint
CREATE INDEX "outbound_messages_quote_idx" ON "outbound_messages" USING btree ("organization_id","quote_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "price_exceptions_current_unique" ON "price_exceptions" USING btree ("organization_id","order_id","line_id") WHERE "price_exceptions"."superseded_at" is null;--> statement-breakpoint
CREATE INDEX "price_exceptions_queue_idx" ON "price_exceptions" USING btree ("organization_id","status","asked_at","id") WHERE "price_exceptions"."superseded_at" is null;--> statement-breakpoint
CREATE INDEX "quote_events_quote_idx" ON "quote_events" USING btree ("organization_id","quote_id","id");--> statement-breakpoint
CREATE INDEX "quote_lines_item_idx" ON "quote_lines" USING btree ("organization_id","item_id");--> statement-breakpoint
CREATE INDEX "quote_revisions_customer_idx" ON "quote_revisions" USING btree ("organization_id","customer_id");--> statement-breakpoint
CREATE INDEX "quotes_filed_idx" ON "quotes" USING btree ("organization_id","filed_at","id");