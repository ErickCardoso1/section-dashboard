CREATE TABLE `absences` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_id` integer,
	`rank` text DEFAULT '' NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`note` text
);
--> statement-breakpoint
CREATE TABLE `birthdays` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`cpf` text,
	`rank` text DEFAULT '' NOT NULL,
	`name` text NOT NULL,
	`birth_date` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `chief` (
	`id` integer PRIMARY KEY NOT NULL,
	`name` text DEFAULT '' NOT NULL,
	`rank` text DEFAULT '' NOT NULL,
	`photo` text,
	`status` text DEFAULT 'present' NOT NULL,
	`updated_at` text
);
--> statement-breakpoint
CREATE TABLE `completed_tasks` (
	`task_id` text PRIMARY KEY NOT NULL,
	`completed_at` text
);
--> statement-breakpoint
CREATE TABLE `config` (
	`key` text PRIMARY KEY NOT NULL,
	`value` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`date` text NOT NULL,
	`title` text NOT NULL,
	`time` text,
	`end` text,
	`color` text,
	`synced_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `members` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`rank` text DEFAULT '' NOT NULL,
	`name` text NOT NULL,
	`full_name` text DEFAULT '' NOT NULL
);
--> statement-breakpoint
CREATE TABLE `notices` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`text` text DEFAULT '' NOT NULL,
	`photo` text,
	`priority` text DEFAULT 'normal' NOT NULL,
	`start` text,
	`end` text,
	`active` integer DEFAULT true NOT NULL,
	`created_at` text
);
--> statement-breakpoint
CREATE TABLE `tasks` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`title` text NOT NULL,
	`time` text,
	`date` text,
	`created_at` text
);
--> statement-breakpoint
CREATE TABLE `vacations` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`member_id` integer,
	`reference_year` integer,
	`rank` text DEFAULT '' NOT NULL,
	`name` text NOT NULL,
	`start` text NOT NULL,
	`end` text NOT NULL,
	`note` text
);
