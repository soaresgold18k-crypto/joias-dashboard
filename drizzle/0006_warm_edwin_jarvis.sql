ALTER TABLE `exchanges` MODIFY COLUMN `productId` int NOT NULL DEFAULT 0;--> statement-breakpoint
ALTER TABLE `exchanges` ADD `productName` varchar(255);