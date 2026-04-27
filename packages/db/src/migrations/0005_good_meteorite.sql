DELETE FROM download_logs;
DELETE FROM dismissed_announcements;
DELETE FROM files;
DELETE FROM folders;
ALTER TABLE `folders` ADD `grade` text NOT NULL;