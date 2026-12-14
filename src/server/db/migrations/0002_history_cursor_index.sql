DROP INDEX `questions_published_at_idx`;--> statement-breakpoint
CREATE INDEX `questions_published_at_idx` ON `questions` (`published_at`,`id`);