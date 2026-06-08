-- CreateEnum
CREATE TYPE "SystemRole" AS ENUM ('SUPER_ADMIN', 'USER');

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "SystemRole" "SystemRole" NOT NULL DEFAULT 'USER';
