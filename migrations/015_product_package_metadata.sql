-- Explicit package metadata keeps volume products separate from shipping weight.
ALTER TABLE products ADD COLUMN IF NOT EXISTS package_value integer;
ALTER TABLE products ADD COLUMN IF NOT EXISTS package_unit text NOT NULL DEFAULT 'kg';
ALTER TABLE products ADD COLUMN IF NOT EXISTS shipping_weight_grams integer;
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'products_package_unit'
  ) THEN
    ALTER TABLE products ADD CONSTRAINT products_package_unit
      CHECK (package_unit IN ('kg', 'g', 'l', 'ml', 'piece'));
  END IF;
END $$;
