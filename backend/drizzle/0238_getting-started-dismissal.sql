CREATE TABLE "getting_started_dismissal" (
	"getting_started_dismissal_id" text PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"organization_id" text NOT NULL,
	"created_at" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "getting_started_dismissal" ADD CONSTRAINT "getting_started_dismissal_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "getting_started_dismissal" ADD CONSTRAINT "getting_started_dismissal_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "getting_started_dismissal_user_organization_unique" ON "getting_started_dismissal" USING btree ("user_id","organization_id");