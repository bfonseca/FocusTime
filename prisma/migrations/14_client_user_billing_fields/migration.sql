-- 14: morada de faturação estruturada no cliente + identificação fiscal/contactos/morada no utilizador.
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "addressLine1" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "addressLine2" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "postalCode" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "locality" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "district" TEXT;
ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "country" TEXT;

-- Migrar a morada legacy (texto livre) para as duas linhas, preservando o resto na linha 2.
UPDATE "Client"
SET
  "addressLine1" = split_part("billingAddress", E'\n', 1),
  "addressLine2" = CASE
    WHEN position(E'\n' in "billingAddress") > 0
      THEN NULLIF(substring("billingAddress" from position(E'\n' in "billingAddress") + 1), '')
    ELSE NULL
  END
WHERE "billingAddress" IS NOT NULL
  AND btrim("billingAddress") <> ''
  AND "addressLine1" IS NULL;

ALTER TABLE "Client" DROP COLUMN IF EXISTS "billingAddress";

ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "taxId" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "phone" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "socialNetworks" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "addressLine1" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "addressLine2" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "postalCode" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "locality" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "city" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "district" TEXT;
ALTER TABLE "User" ADD COLUMN IF NOT EXISTS "country" TEXT;
