CREATE TABLE `disruption_links` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`place` text NOT NULL,
	`line_a_id` text NOT NULL,
	`line_a_name` text NOT NULL,
	`line_a_reason` text NOT NULL,
	`line_a_started_at` text NOT NULL,
	`line_a_ended_at` text,
	`line_b_id` text NOT NULL,
	`line_b_name` text NOT NULL,
	`line_b_reason` text NOT NULL,
	`line_b_started_at` text NOT NULL,
	`line_b_ended_at` text,
	`status` text DEFAULT 'suggested' NOT NULL,
	`decided_by` text,
	`decided_at` text,
	`is_synthetic` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `uniq_links_pair` ON `disruption_links` (`is_synthetic`,`line_a_id`,`line_a_started_at`,`line_b_id`,`line_b_started_at`);--> statement-breakpoint
CREATE INDEX `idx_links_status` ON `disruption_links` (`status`);