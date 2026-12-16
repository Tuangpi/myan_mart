ALTER TYPE "UserStatus" ADD VALUE IF NOT EXISTS 'RESTRICTED';
ALTER TYPE "UserStatus" ADD VALUE IF NOT EXISTS 'BANNED';
ALTER TYPE "StoreStatus" ADD VALUE IF NOT EXISTS 'BANNED';
ALTER TYPE "ProductStatus" ADD VALUE IF NOT EXISTS 'PENDING_REVIEW';
ALTER TYPE "ProductStatus" ADD VALUE IF NOT EXISTS 'HIDDEN';
ALTER TYPE "ProductStatus" ADD VALUE IF NOT EXISTS 'REJECTED';

CREATE TYPE "AdminRole" AS ENUM ('SUPER_ADMIN', 'SELLER_VERIFICATION', 'TRUST_SAFETY', 'SUPPORT', 'CATALOG_MODERATOR', 'FINANCE', 'AUDITOR');
CREATE TYPE "CaseStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'WAITING_FOR_EVIDENCE', 'RESOLVED', 'REJECTED');
CREATE TYPE "DisputeStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'BUYER_EVIDENCE_REQUESTED', 'SELLER_EVIDENCE_REQUESTED', 'RESOLVED_FOR_BUYER', 'RESOLVED_FOR_SELLER', 'CLOSED');
CREATE TYPE "AppealStatus" AS ENUM ('OPEN', 'UNDER_REVIEW', 'ACCEPTED', 'REJECTED');

ALTER TABLE "users" ADD COLUMN "admin_role" "AdminRole";

CREATE TABLE "verification_documents" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "document_type" TEXT NOT NULL,
    "reference" TEXT NOT NULL,
    "review_note" TEXT,
    "reviewed_by" TEXT,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "verification_documents_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "moderation_cases" (
    "id" TEXT NOT NULL,
    "reporter_id" TEXT,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "status" "CaseStatus" NOT NULL DEFAULT 'OPEN',
    "internal_note" TEXT,
    "resolved_by" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "moderation_cases_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "disputes" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "opened_by_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "status" "DisputeStatus" NOT NULL DEFAULT 'OPEN',
    "decision_note" TEXT,
    "resolved_by" TEXT,
    "resolved_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "disputes_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "appeals" (
    "id" TEXT NOT NULL,
    "submitter_id" TEXT NOT NULL,
    "target_type" TEXT NOT NULL,
    "target_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "evidence" JSONB NOT NULL DEFAULT '[]',
    "status" "AppealStatus" NOT NULL DEFAULT 'OPEN',
    "decision_note" TEXT,
    "decided_by" TEXT,
    "decided_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "appeals_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "payout_holds" (
    "id" TEXT NOT NULL,
    "store_id" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" TEXT NOT NULL,
    "released_by" TEXT,
    "released_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "payout_holds_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "payout_holds_store_id_key" ON "payout_holds"("store_id");
CREATE INDEX "verification_documents_store_id_idx" ON "verification_documents"("store_id");
CREATE INDEX "moderation_cases_status_idx" ON "moderation_cases"("status");
CREATE INDEX "moderation_cases_target_type_target_id_idx" ON "moderation_cases"("target_type", "target_id");
CREATE INDEX "disputes_order_id_idx" ON "disputes"("order_id");
CREATE INDEX "disputes_status_idx" ON "disputes"("status");
CREATE INDEX "appeals_submitter_id_idx" ON "appeals"("submitter_id");
CREATE INDEX "appeals_status_idx" ON "appeals"("status");
CREATE INDEX "payout_holds_active_idx" ON "payout_holds"("active");

ALTER TABLE "verification_documents" ADD CONSTRAINT "verification_documents_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "moderation_cases" ADD CONSTRAINT "moderation_cases_reporter_id_fkey" FOREIGN KEY ("reporter_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "disputes" ADD CONSTRAINT "disputes_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "appeals" ADD CONSTRAINT "appeals_submitter_id_fkey" FOREIGN KEY ("submitter_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "payout_holds" ADD CONSTRAINT "payout_holds_store_id_fkey" FOREIGN KEY ("store_id") REFERENCES "stores"("id") ON DELETE CASCADE ON UPDATE CASCADE;