CREATE TABLE `products` (
	`id` int AUTO_INCREMENT NOT NULL,
	`blingId` varchar(64) NOT NULL,
	`name` text NOT NULL,
	`description` text,
	`costPrice` int NOT NULL,
	`salePrice` int NOT NULL,
	`profitMargin` int,
	`lastSyncedAt` timestamp DEFAULT (now()),
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `products_id` PRIMARY KEY(`id`),
	CONSTRAINT `products_blingId_unique` UNIQUE(`blingId`)
);
--> statement-breakpoint
CREATE TABLE `reports` (
	`id` int AUTO_INCREMENT NOT NULL,
	`month` varchar(7) NOT NULL,
	`totalSales` int NOT NULL,
	`totalCost` int NOT NULL,
	`totalProfit` int NOT NULL,
	`totalItems` int NOT NULL,
	`pdfUrl` text,
	`pdfKey` text,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `reports_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `sales` (
	`id` int AUTO_INCREMENT NOT NULL,
	`blingOrderId` varchar(64) NOT NULL,
	`productId` int NOT NULL,
	`quantity` int NOT NULL DEFAULT 1,
	`salePrice` int NOT NULL,
	`costPrice` int NOT NULL,
	`profit` int NOT NULL,
	`profitMargin` int,
	`saleDate` timestamp NOT NULL,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	CONSTRAINT `sales_id` PRIMARY KEY(`id`),
	CONSTRAINT `sales_blingOrderId_unique` UNIQUE(`blingOrderId`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`highValueThreshold` int DEFAULT 50000,
	`dailyProfitTarget` int DEFAULT 100000,
	`notificationEmail` varchar(320),
	`enableEmailNotifications` int DEFAULT 1,
	`createdAt` timestamp NOT NULL DEFAULT (now()),
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `settings_id` PRIMARY KEY(`id`)
);
