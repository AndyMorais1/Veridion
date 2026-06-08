/*
  Warnings:

  - You are about to drop the column `SystemRole` on the `User` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "User" DROP COLUMN "SystemRole",
ADD COLUMN     "systemRole" "SystemRole" NOT NULL DEFAULT 'USER';
