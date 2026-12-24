ALTER TABLE "stores"
  ADD COLUMN "nrc_encrypted" TEXT,
  ADD COLUMN "pickup_address" TEXT,
  ADD COLUMN "payout_account_name" TEXT,
  ADD COLUMN "payout_account_encrypted" TEXT;

CREATE UNIQUE INDEX "verification_documents_store_id_document_type_key"
  ON "verification_documents"("store_id", "document_type");