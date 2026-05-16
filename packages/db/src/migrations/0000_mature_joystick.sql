CREATE TABLE "activity_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"event_type" text NOT NULL,
	"user_id" text,
	"user_role" text NOT NULL,
	"metadata" text NOT NULL,
	"timestamp" timestamp NOT NULL,
	"grade" text,
	"stream" text
);
--> statement-breakpoint
CREATE TABLE "announcements" (
	"id" text PRIMARY KEY NOT NULL,
	"title" text NOT NULL,
	"content" text NOT NULL,
	"teacher_name" text,
	"target_grade" text,
	"priority" text NOT NULL,
	"expires_at" timestamp,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_attachments" (
	"id" text PRIMARY KEY NOT NULL,
	"message_id" text NOT NULL,
	"file_name" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"file_path" text NOT NULL,
	"uploaded_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "chat_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"room_id" text NOT NULL,
	"sender_name" text NOT NULL,
	"sender_id" text,
	"sender_role" text NOT NULL,
	"content" text NOT NULL,
	"has_attachment" boolean DEFAULT false NOT NULL,
	"created_at" timestamp NOT NULL,
	"is_answered" boolean DEFAULT false NOT NULL,
	"answered_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "chat_rooms" (
	"id" text PRIMARY KEY NOT NULL,
	"type" text NOT NULL,
	"grade" text,
	"stream" text,
	"name" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dismissed_announcements" (
	"id" text PRIMARY KEY NOT NULL,
	"announcement_id" text NOT NULL,
	"session_id" text NOT NULL,
	"dismissed_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "download_logs" (
	"id" text PRIMARY KEY NOT NULL,
	"file_id" text NOT NULL,
	"session_id" text NOT NULL,
	"downloaded_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "files" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"folder_id" text,
	"uploaded_by" text,
	"description" text,
	"shared_file_id" text,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "folders" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"parent_id" text,
	"grade" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "message_votes" (
	"id" text PRIMARY KEY NOT NULL,
	"message_id" text NOT NULL,
	"voter_id" text NOT NULL,
	"vote_type" text NOT NULL,
	"voted_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "performance_marks" (
	"id" text PRIMARY KEY NOT NULL,
	"upload_id" text NOT NULL,
	"student_username" text NOT NULL,
	"student_number" text NOT NULL,
	"subject_name" text NOT NULL,
	"assignment_mark" integer,
	"test_mark" integer,
	"exam_mark" integer,
	"subject_average" integer
);
--> statement-breakpoint
CREATE TABLE "performance_uploads" (
	"id" text PRIMARY KEY NOT NULL,
	"grade" text NOT NULL,
	"stream" text NOT NULL,
	"term" text NOT NULL,
	"overwrite" boolean DEFAULT false NOT NULL,
	"student_count" integer NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shared_files" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"grade" text NOT NULL,
	"subject" text NOT NULL,
	"description" text,
	"tags" text,
	"category" text,
	"due_date" timestamp,
	"reference_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "stream_subjects" (
	"id" text PRIMARY KEY NOT NULL,
	"stream_id" text NOT NULL,
	"subject_name" text NOT NULL,
	"created_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "streams" (
	"id" text PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"icon" text NOT NULL,
	"grade" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "student_sessions" (
	"id" text PRIMARY KEY NOT NULL,
	"student_id" text NOT NULL,
	"session_token" text NOT NULL,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp NOT NULL,
	CONSTRAINT "student_sessions_session_token_unique" UNIQUE("session_token")
);
--> statement-breakpoint
CREATE TABLE "students" (
	"id" text PRIMARY KEY NOT NULL,
	"username" text NOT NULL,
	"student_number" text NOT NULL,
	"grade" text NOT NULL,
	"stream" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL,
	CONSTRAINT "students_username_unique" UNIQUE("username"),
	CONSTRAINT "students_student_number_unique" UNIQUE("student_number")
);
--> statement-breakpoint
CREATE TABLE "teacher_files" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"original_name" text NOT NULL,
	"mime_type" text NOT NULL,
	"size" integer NOT NULL,
	"folder_id" text,
	"description" text,
	"tags" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teacher_folders" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"parent_id" text,
	"description" text,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
ALTER TABLE "chat_attachments" ADD CONSTRAINT "chat_attachments_message_id_chat_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "chat_messages" ADD CONSTRAINT "chat_messages_room_id_chat_rooms_id_fk" FOREIGN KEY ("room_id") REFERENCES "public"."chat_rooms"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dismissed_announcements" ADD CONSTRAINT "dismissed_announcements_announcement_id_announcements_id_fk" FOREIGN KEY ("announcement_id") REFERENCES "public"."announcements"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "message_votes" ADD CONSTRAINT "message_votes_message_id_chat_messages_id_fk" FOREIGN KEY ("message_id") REFERENCES "public"."chat_messages"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "performance_marks" ADD CONSTRAINT "performance_marks_upload_id_performance_uploads_id_fk" FOREIGN KEY ("upload_id") REFERENCES "public"."performance_uploads"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "stream_subjects" ADD CONSTRAINT "stream_subjects_stream_id_streams_id_fk" FOREIGN KEY ("stream_id") REFERENCES "public"."streams"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "student_sessions" ADD CONSTRAINT "student_sessions_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;