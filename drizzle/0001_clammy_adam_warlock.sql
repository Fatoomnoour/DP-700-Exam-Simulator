CREATE TABLE `learner_state` (
	`user_key` text PRIMARY KEY NOT NULL,
	`state_json` text NOT NULL,
	`updated_at` text NOT NULL
);
