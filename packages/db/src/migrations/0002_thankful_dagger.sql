CREATE TABLE `announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`title` text NOT NULL,
	`content` text NOT NULL,
	`target_grade` text,
	`priority` text NOT NULL,
	`expires_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `dismissed_announcements` (
	`id` text PRIMARY KEY NOT NULL,
	`announcement_id` text NOT NULL,
	`session_id` text NOT NULL,
	`dismissed_at` integer NOT NULL,
	FOREIGN KEY (`announcement_id`) REFERENCES `announcements`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_stream_subjects` (
	`id` text PRIMARY KEY NOT NULL,
	`stream_id` text NOT NULL,
	`subject_name` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`stream_id`) REFERENCES `streams`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
INSERT INTO `__new_stream_subjects`("id", "stream_id", "subject_name", "created_at") SELECT "id", "stream_id", "subject_name", "created_at" FROM `stream_subjects`;--> statement-breakpoint
DROP TABLE `stream_subjects`;--> statement-breakpoint
ALTER TABLE `__new_stream_subjects` RENAME TO `stream_subjects`;--> statement-breakpoint
PRAGMA foreign_keys=ON;