CREATE TABLE `attempts` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`user_key` text NOT NULL,
	`score` integer NOT NULL,
	`total` integer NOT NULL,
	`mode` text NOT NULL,
	`date` text NOT NULL,
	`areas` text NOT NULL
);
