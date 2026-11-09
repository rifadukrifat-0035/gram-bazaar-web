-- Reconciled package metadata follows immutable R7C migration015.
-- Package volume is descriptive and separate from verified shipping weight.
ALTER TABLE products ADD COLUMN IF NOT EXISTS package_value integer;
ALTER TABLE products ADD COLUMN IF NOT EXISTS package_unit text NOT NULL DEFAULT 'kg';
ALTER TABLE products ADD COLUMN IF NOT EXISTS shipping_weight_grams integer;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='products_package_unit' AND conrelid='products'::regclass) THEN
    ALTER TABLE products ADD CONSTRAINT products_package_unit
      CHECK (package_unit IN ('kg','g','l','ml','piece'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='products_package_value_positive' AND conrelid='products'::regclass) THEN
    ALTER TABLE products ADD CONSTRAINT products_package_value_positive
      CHECK (package_value IS NULL OR package_value > 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='products_shipping_weight_positive' AND conrelid='products'::regclass) THEN
    ALTER TABLE products ADD CONSTRAINT products_shipping_weight_positive
      CHECK (shipping_weight_grams IS NULL OR shipping_weight_grams > 0);
  END IF;
END $$;
