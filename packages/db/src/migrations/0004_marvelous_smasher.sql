CREATE TABLE `activity_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`event_type` text NOT NULL,
	`user_id` text,
	`user_role` text NOT NULL,
	`metadata` text NOT NULL,
	`timestamp` integer NOT NULL,
	`grade` text,
	`stream` text
);
