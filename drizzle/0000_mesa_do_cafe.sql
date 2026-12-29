CREATE TABLE `deals` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`op` text NOT NULL,
	`payload` text NOT NULL,
	`kind` text NOT NULL,
	`partner` integer NOT NULL,
	`name` text NOT NULL,
	`day` text NOT NULL,
	`due` text NOT NULL,
	`cancelled` text,
	`grams` integer NOT NULL,
	`amount` integer NOT NULL,
	`price` integer,
	`coffee` text DEFAULT '' NOT NULL,
	`crop` text DEFAULT '' NOT NULL,
	`drink` text DEFAULT '' NOT NULL,
	`location` text DEFAULT '' NOT NULL,
	`reference` text DEFAULT '' NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	FOREIGN KEY (`partner`) REFERENCES `partners`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `deals_op_unique` ON `deals` (`op`);--> statement-breakpoint
CREATE INDEX `deal_day` ON `deals` (`day`);--> statement-breakpoint
CREATE INDEX `deal_partner` ON `deals` (`partner`);--> statement-breakpoint
CREATE TABLE `lines` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`sale` integer NOT NULL,
	`lot` integer NOT NULL,
	`grams` integer NOT NULL,
	`price` integer NOT NULL,
	`amount` integer NOT NULL,
	FOREIGN KEY (`sale`) REFERENCES `deals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`lot`) REFERENCES `deals`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `lines_lot` ON `lines` (`lot`);--> statement-breakpoint
CREATE UNIQUE INDEX `sale_lot` ON `lines` (`sale`,`lot`);--> statement-breakpoint
CREATE TABLE `partners` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`normalized` text NOT NULL,
	`supplier` integer DEFAULT 0 NOT NULL,
	`buyer` integer DEFAULT 0 NOT NULL,
	`phone` text DEFAULT '' NOT NULL,
	`city` text DEFAULT '' NOT NULL,
	`document` text DEFAULT '' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `partners_normalized_unique` ON `partners` (`normalized`);--> statement-breakpoint
CREATE TABLE `payments` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`op` text NOT NULL,
	`deal` integer NOT NULL,
	`amount` integer NOT NULL,
	`day` text NOT NULL,
	`method` text NOT NULL,
	FOREIGN KEY (`deal`) REFERENCES `deals`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `payments_op_unique` ON `payments` (`op`);--> statement-breakpoint
CREATE INDEX `payments_deal` ON `payments` (`deal`);