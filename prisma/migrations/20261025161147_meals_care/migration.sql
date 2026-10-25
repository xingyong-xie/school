-- CreateTable
CREATE TABLE `MealMenu` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `classId` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `mealType` ENUM('BREAKFAST', 'LUNCH', 'DINNER', 'SNACK') NOT NULL,
    `content` TEXT NULL,
    `updatedById` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MealMenu_date_idx`(`date`),
    UNIQUE INDEX `MealMenu_classId_date_mealType_key`(`classId`, `date`, `mealType`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `MealMenuPhoto` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `menuId` INTEGER NOT NULL,
    `data` MEDIUMBLOB NOT NULL,
    `mimeType` VARCHAR(191) NOT NULL,
    `size` INTEGER NOT NULL,
    `sortOrder` INTEGER NOT NULL DEFAULT 0,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `MealMenuPhoto_menuId_sortOrder_idx`(`menuId`, `sortOrder`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `DailyCareRecord` (
    `id` INTEGER NOT NULL AUTO_INCREMENT,
    `studentId` INTEGER NOT NULL,
    `date` VARCHAR(191) NOT NULL,
    `classId` INTEGER NULL,
    `breakfast` ENUM('FINISHED', 'PARTIAL', 'NONE') NULL,
    `lunch` ENUM('FINISHED', 'PARTIAL', 'NONE') NULL,
    `dinner` ENUM('FINISHED', 'PARTIAL', 'NONE') NULL,
    `snack` ENUM('FINISHED', 'PARTIAL', 'NONE') NULL,
    `waterCups` INTEGER NULL,
    `napStatus` ENUM('SLEPT', 'SLEPT_LATE', 'AWAKE') NULL,
    `napNote` VARCHAR(191) NULL,
    `toiletCount` INTEGER NULL,
    `mood` ENUM('HAPPY', 'CALM', 'ACTIVE', 'TIRED', 'UNEASY') NULL,
    `note` TEXT NULL,
    `recordedById` INTEGER NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `DailyCareRecord_classId_date_idx`(`classId`, `date`),
    INDEX `DailyCareRecord_date_idx`(`date`),
    UNIQUE INDEX `DailyCareRecord_studentId_date_key`(`studentId`, `date`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `MealMenu` ADD CONSTRAINT `MealMenu_classId_fkey` FOREIGN KEY (`classId`) REFERENCES `SchoolClass`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MealMenu` ADD CONSTRAINT `MealMenu_updatedById_fkey` FOREIGN KEY (`updatedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `MealMenuPhoto` ADD CONSTRAINT `MealMenuPhoto_menuId_fkey` FOREIGN KEY (`menuId`) REFERENCES `MealMenu`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DailyCareRecord` ADD CONSTRAINT `DailyCareRecord_studentId_fkey` FOREIGN KEY (`studentId`) REFERENCES `Student`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `DailyCareRecord` ADD CONSTRAINT `DailyCareRecord_recordedById_fkey` FOREIGN KEY (`recordedById`) REFERENCES `User`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
