CREATE TABLE `shared_files` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`original_name` text NOT NULL,
	`mime_type` text NOT NULL,
	`size` integer NOT NULL,
	`grade` text NOT NULL,
	`subject` text NOT NULL,
	`description` text,
	`reference_count` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
ALTER TABLE `files` ADD `description` text;--> statement-breakpoint
ALTER TABLE `files` ADD `shared_file_id` text;