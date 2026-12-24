ALTER TABLE "stores"
ADD COLUMN "enabled_payment_methods" JSONB NOT NULL DEFAULT '["COD"]';