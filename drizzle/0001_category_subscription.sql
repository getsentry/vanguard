CREATE TABLE "CategorySubscription" (
	"id" text PRIMARY KEY NOT NULL,
	"categoryId" text NOT NULL,
	"userId" text NOT NULL,
	"createdAt" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "CategorySubscription_categoryId_userId_unique" UNIQUE("categoryId","userId")
);
--> statement-breakpoint
ALTER TABLE "CategorySubscription" ADD CONSTRAINT "CategorySubscription_categoryId_Category_id_fk" FOREIGN KEY ("categoryId") REFERENCES "public"."Category"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "CategorySubscription" ADD CONSTRAINT "CategorySubscription_userId_User_id_fk" FOREIGN KEY ("userId") REFERENCES "public"."User"("id") ON DELETE no action ON UPDATE no action;