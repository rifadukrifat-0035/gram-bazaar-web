CREATE TABLE IF NOT EXISTS carts(user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, items jsonb NOT NULL DEFAULT '[]');
CREATE TABLE IF NOT EXISTS preferences(user_id text PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, language text NOT NULL DEFAULT 'bn');
CREATE TABLE IF NOT EXISTS customer_notes(phone text PRIMARY KEY, note text NOT NULL);
CREATE TABLE IF NOT EXISTS reviews(id text PRIMARY KEY, order_id text NOT NULL REFERENCES orders(id), user_id text NOT NULL REFERENCES users(id), product_id text NOT NULL REFERENCES products(id), rating integer NOT NULL CHECK(rating BETWEEN 1 AND 5), message text NOT NULL, moderation text NOT NULL DEFAULT 'pending', created_at timestamptz DEFAULT now(), UNIQUE(order_id,product_id));
