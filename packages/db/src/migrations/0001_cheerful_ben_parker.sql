PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_stream_subjects` (
	`id` text PRIMARY KEY NOT NULL,
	`stream_id` text NOT NULL,
	`subject_name` text NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_stream_subjects`("id", "stream_id", "subject_name", "created_at") SELECT "id", "stream_id", "subject_name", "created_at" FROM `stream_subjects`;--> statement-breakpoint
DROP TABLE `stream_subjects`;--> statement-breakpoint
ALTER TABLE `__new_stream_subjects` RENAME TO `stream_subjects`;--> statement-breakpoint
PRAGMA foreign_keys=ON;