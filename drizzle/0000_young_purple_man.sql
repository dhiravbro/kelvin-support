CREATE TABLE `cases` (
	`id` text PRIMARY KEY NOT NULL,
	`session` text NOT NULL,
	`created` integer NOT NULL,
	`message` text NOT NULL,
	`level` text NOT NULL,
	`owner` text NOT NULL,
	`reply` text NOT NULL,
	`status` text NOT NULL,
	`ref` text
);
