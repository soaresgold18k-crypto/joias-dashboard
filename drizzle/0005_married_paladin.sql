CREATE TABLE `exchanges` (
	`id` int AUTO_INCREMENT NOT NULL,
	`blingOrderId` varchar(64) NOT NULL,
	`productId` int NOT NULL,
	`quantity` int NOT NULL DEFAULT 1,
	`costPrice` int NOT NULL,
	`reason` text,
	`exchangeDate` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `exchanges_id` PRIMARY KEY(`id`)
);
