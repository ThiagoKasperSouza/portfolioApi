-- AlterTable
ALTER TABLE "Project" DROP COLUMN "artifacts",
ADD COLUMN     "artifacts" JSONB NOT NULL DEFAULT '[]';
