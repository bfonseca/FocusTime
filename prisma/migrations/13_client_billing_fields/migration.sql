-- Campos opcionais de identificação fiscal, faturação e contactos do cliente.
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "taxId" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "billingAddress" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "email" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "socialNetworks" TEXT;
