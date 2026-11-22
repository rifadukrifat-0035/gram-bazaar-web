-- Included transactionally by runtime-compatibility.sql after operator checks.
-- Scope values originate from the server's validated operation and request.
CREATE FUNCTION gram_runtime_private.scope_value(field text) RETURNS text
LANGUAGE SQL STABLE SECURITY INVOKER SET search_path = pg_catalog
RETURN (NULLIF(current_setting('gram_bazaar.runtime_scope', true), '')::jsonb ->> field);
REVOKE ALL ON FUNCTION gram_runtime_private.scope_value(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gram_runtime_private.scope_value(text) TO :"runtime_role";


GRANT SELECT (id, email, name, role, addresses) ON public.users TO :"runtime_role";

GRANT INSERT (id, email, name, password) ON public.users TO :"runtime_role";

GRANT UPDATE (addresses) ON public.users TO :"runtime_role";

GRANT SELECT (token, user_id, expires_at, mfa_verified_at) ON public.sessions TO :"runtime_role";

GRANT INSERT (token, user_id, expires_at, mfa_verified_at) ON public.sessions TO :"runtime_role";

GRANT UPDATE (expires_at) ON public.sessions TO :"runtime_role";

GRANT DELETE ON public.sessions TO :"runtime_role";

GRANT SELECT (id, en, bn) ON public.categories TO :"runtime_role";

GRANT INSERT (id, en, bn) ON public.categories TO :"runtime_role";

GRANT UPDATE (en, bn) ON public.categories TO :"runtime_role";

GRANT SELECT (id, sku, en, bn, description_en, description_bn, category, price, cost, stock, reserved, quarantined, threshold, status, weights, package_value, package_unit, shipping_weight_grams, image, featured, gallery, min_quantity, max_quantity, quantity_step, delivery_rules, created_at) ON public.products TO :"runtime_role";

GRANT INSERT (id, sku, en, bn, description_en, description_bn, category, price, cost, stock, threshold, status, weights, package_value, package_unit, shipping_weight_grams, image, featured, gallery, min_quantity, max_quantity, quantity_step, delivery_rules) ON public.products TO :"runtime_role";

GRANT UPDATE (sku, en, bn, description_en, description_bn, category, price, cost, stock, reserved, quarantined, threshold, status, weights, package_value, package_unit, shipping_weight_grams, image, featured, gallery, min_quantity, max_quantity, quantity_step, delivery_rules) ON public.products TO :"runtime_role";

GRANT SELECT (key, value) ON public.settings TO :"runtime_role";

GRANT UPDATE (value) ON public.settings TO :"runtime_role";

GRANT SELECT (id, token_hash, request_key, request_hash, user_id, customer, items, subtotal, shipping, total, cost, status, payment, method, shipment, history, created_at, locale, cost_items, review_status, review_revision, review_history) ON public.orders TO :"runtime_role";

GRANT INSERT (id, token_hash, request_key, request_hash, user_id, customer, items, subtotal, shipping, total, cost, method, history, locale, cost_items) ON public.orders TO :"runtime_role";

GRANT UPDATE (status, payment, shipment, history, review_status, review_revision, review_history) ON public.orders TO :"runtime_role";

GRANT SELECT (id, product_id, order_id, delta, kind, actor, created_at, reason, quarantine_delta, balance_stock, balance_quarantined, request_hash) ON public.inventory TO :"runtime_role";

GRANT INSERT (id, product_id, order_id, delta, kind, actor, reason, quarantine_delta, balance_stock, balance_quarantined, request_hash) ON public.inventory TO :"runtime_role";

GRANT SELECT (id, action, detail, created_at) ON public.audit TO :"runtime_role";

GRANT INSERT (id, actor, action, detail) ON public.audit TO :"runtime_role";

GRANT SELECT (session, kind, path, source, created_at) ON public.events TO :"runtime_role";

GRANT INSERT (id, session, kind, path, source) ON public.events TO :"runtime_role";

GRANT SELECT (key, count, expires_at) ON public.rate_limits TO :"runtime_role";

GRANT INSERT (key, count, expires_at) ON public.rate_limits TO :"runtime_role";

GRANT UPDATE (count, expires_at) ON public.rate_limits TO :"runtime_role";

GRANT SELECT (id, mime, data, created_at) ON public.media TO :"runtime_role";

GRANT INSERT (id, mime, data) ON public.media TO :"runtime_role";

GRANT SELECT (user_id, items, revision, updated_at) ON public.carts TO :"runtime_role";

GRANT INSERT (user_id, items, revision) ON public.carts TO :"runtime_role";

GRANT UPDATE (items, revision, updated_at) ON public.carts TO :"runtime_role";

GRANT SELECT (user_id, language) ON public.preferences TO :"runtime_role";

GRANT INSERT (user_id, language) ON public.preferences TO :"runtime_role";

GRANT UPDATE (language) ON public.preferences TO :"runtime_role";

GRANT SELECT (phone, note) ON public.customer_notes TO :"runtime_role";

GRANT INSERT (phone, note) ON public.customer_notes TO :"runtime_role";

GRANT UPDATE (note) ON public.customer_notes TO :"runtime_role";

GRANT SELECT (id, order_id, user_id, product_id, rating, message, moderation, created_at) ON public.reviews TO :"runtime_role";

GRANT INSERT (id, order_id, user_id, product_id, rating, message) ON public.reviews TO :"runtime_role";

GRANT UPDATE (rating, message, moderation) ON public.reviews TO :"runtime_role";

GRANT SELECT (id, order_id, detail, created_at) ON public.shipment_events TO :"runtime_role";

GRANT INSERT (id, order_id, actor, detail) ON public.shipment_events TO :"runtime_role";

GRANT SELECT (id, event_key, kind, order_id, product_id, channel, locale, status, attempts, next_attempt_at, lease_token, lease_until, failure_category, external_id, acknowledged_at, acknowledged_by, created_at, updated_at) ON public.notification_outbox TO :"runtime_role";

GRANT INSERT (id, event_key, kind, order_id, product_id, channel, locale, status, failure_category) ON public.notification_outbox TO :"runtime_role";

GRANT UPDATE (acknowledged_at, acknowledged_by, updated_at, status, failure_category, attempts, lease_token, lease_until, external_id, next_attempt_at) ON public.notification_outbox TO :"runtime_role";

GRANT SELECT (user_id, secret_ciphertext, enabled, pending_until, last_step, updated_at) ON public.staff_mfa TO :"runtime_role";

GRANT INSERT (user_id, secret_ciphertext, pending_until) ON public.staff_mfa TO :"runtime_role";

GRANT UPDATE (secret_ciphertext, enabled, pending_until, last_step, updated_at) ON public.staff_mfa TO :"runtime_role";

GRANT SELECT (token_hash, user_id, expires_at, attempts) ON public.mfa_challenges TO :"runtime_role";

GRANT INSERT (token_hash, user_id, expires_at) ON public.mfa_challenges TO :"runtime_role";

GRANT UPDATE (attempts) ON public.mfa_challenges TO :"runtime_role";

GRANT DELETE ON public.mfa_challenges TO :"runtime_role";

GRANT SELECT (user_id, code_hash) ON public.mfa_recovery_codes TO :"runtime_role";

GRANT INSERT (user_id, code_hash) ON public.mfa_recovery_codes TO :"runtime_role";

GRANT DELETE ON public.mfa_recovery_codes TO :"runtime_role";

GRANT SELECT (id, user_id, kind, status, created_at, reviewed_at) ON public.privacy_requests TO :"runtime_role";

GRANT INSERT (id, user_id, kind) ON public.privacy_requests TO :"runtime_role";



CREATE POLICY w02_users_select ON public.users FOR SELECT TO :"runtime_role"
  USING ((id = gram_runtime_private.scope_value('account')) OR (gram_runtime_private.scope_value('operation') IN ('auth/login', 'auth/register') AND email = gram_runtime_private.scope_value('email')) OR (gram_runtime_private.scope_value('operation') = 'session' AND EXISTS (SELECT 1 FROM public.sessions s WHERE s.user_id = users.id AND s.expires_at > now())) OR (gram_runtime_private.scope_value('operation') = 'admin/privacy/requests' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND EXISTS (SELECT 1 FROM public.privacy_requests p WHERE p.user_id=users.id AND p.status='requested')));

CREATE POLICY w02_users_insert ON public.users FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('operation') = 'auth/register' AND id = gram_runtime_private.scope_value('account') AND email = gram_runtime_private.scope_value('email') AND role = 'customer');

CREATE POLICY w02_users_update ON public.users FOR UPDATE TO :"runtime_role"
  USING (id = gram_runtime_private.scope_value('account'))
  WITH CHECK (gram_runtime_private.scope_value('write') = 'true' AND (id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'account'));

CREATE POLICY w02_sessions_select ON public.sessions FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') IN ('session', 'auth/logout') AND token = gram_runtime_private.scope_value('session')) OR (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/sessions', 'auth/sessions/revoke', 'auth/logout-all', 'auth/mfa/recovery/regenerate')) OR (gram_runtime_private.scope_value('operation') = 'admin/privacy/retention-preview' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner') AND expires_at < now()));

CREATE POLICY w02_sessions_insert ON public.sessions FOR INSERT TO :"runtime_role"
  WITH CHECK (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/login', 'auth/register', 'auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate'));

CREATE POLICY w02_sessions_update ON public.sessions FOR UPDATE TO :"runtime_role"
  USING (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'auth/mfa/recovery/regenerate')
  WITH CHECK (false);

CREATE POLICY w02_sessions_delete ON public.sessions FOR DELETE TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'auth/logout' AND token = gram_runtime_private.scope_value('session')) OR (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/sessions', 'auth/sessions/revoke', 'auth/logout-all', 'auth/mfa/recovery/regenerate')));

CREATE POLICY w02_categories_select ON public.categories FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'catalog') OR (gram_runtime_private.scope_value('operation') = 'admin/category' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')));

CREATE POLICY w02_categories_insert ON public.categories FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('operation') = 'admin/category' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin'));

CREATE POLICY w02_categories_update ON public.categories FOR UPDATE TO :"runtime_role"
  USING (gram_runtime_private.scope_value('operation') = 'admin/category' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin'))
  WITH CHECK (gram_runtime_private.scope_value('operation') = 'admin/category' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin'));

CREATE POLICY w02_products_select ON public.products FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') IN ('catalog', 'account/cart', 'account/reorder') AND status NOT IN ('draft','discontinued')) OR ((gram_runtime_private.scope_value('operation') = 'admin/product' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory/adjust' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'checkout' AND id IN (SELECT pg_catalog.jsonb_array_elements_text(gram_runtime_private.scope_value('products')::jsonb))) OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND EXISTS (SELECT 1 FROM public.orders AS scoped_order, LATERAL jsonb_array_elements(scoped_order.items) item WHERE scoped_order.id = gram_runtime_private.scope_value('order') AND item->>'id' = products.id))) OR (gram_runtime_private.scope_value('operation') = 'admin/products' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders', 'inventory')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory')) OR (gram_runtime_private.scope_value('operation') = 'admin/notifications/sweep'
    AND gram_runtime_private.scope_value('account') IS NOT NULL
    AND gram_runtime_private.scope_value('role') IN ('owner','admin')
    AND status='active' AND stock-reserved<=threshold));

CREATE POLICY w02_products_insert ON public.products FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('operation') = 'admin/product' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('resource') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin'));

CREATE POLICY w02_products_update ON public.products FOR UPDATE TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'admin/product' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory/adjust' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'checkout' AND id IN (SELECT pg_catalog.jsonb_array_elements_text(gram_runtime_private.scope_value('products')::jsonb))) OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND EXISTS (SELECT 1 FROM public.orders AS scoped_order, LATERAL jsonb_array_elements(scoped_order.items) item WHERE scoped_order.id = gram_runtime_private.scope_value('order') AND item->>'id' = products.id)))
  WITH CHECK ((gram_runtime_private.scope_value('operation') = 'admin/product' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory/adjust' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'checkout' AND id IN (SELECT pg_catalog.jsonb_array_elements_text(gram_runtime_private.scope_value('products')::jsonb))) OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND EXISTS (SELECT 1 FROM public.orders AS scoped_order, LATERAL jsonb_array_elements(scoped_order.items) item WHERE scoped_order.id = gram_runtime_private.scope_value('order') AND item->>'id' = products.id)));

CREATE POLICY w02_settings_select ON public.settings FOR SELECT TO :"runtime_role"
  USING (key IN ('shipping','content'));

CREATE POLICY w02_settings_update ON public.settings FOR UPDATE TO :"runtime_role"
  USING (((gram_runtime_private.scope_value('operation') = 'checkout' OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders'))) AND key = 'shipping') OR (gram_runtime_private.scope_value('operation') = 'admin/settings' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND key = gram_runtime_private.scope_value('resource')))
  WITH CHECK (gram_runtime_private.scope_value('operation') = 'admin/settings' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND key = gram_runtime_private.scope_value('resource'));

CREATE POLICY w02_orders_select ON public.orders FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'checkout' AND user_id IS NOT DISTINCT FROM gram_runtime_private.scope_value('account') AND request_key = gram_runtime_private.scope_value('requestKey') AND request_hash = gram_runtime_private.scope_value('requestHash')) OR (gram_runtime_private.scope_value('operation') = 'track' AND id = gram_runtime_private.scope_value('order') AND token_hash = gram_runtime_private.scope_value('orderToken')) OR (gram_runtime_private.scope_value('operation') IN ('account', 'account/review', 'account/reorder', 'account/privacy/export') AND user_id = gram_runtime_private.scope_value('account')) OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND id = gram_runtime_private.scope_value('order')) OR (gram_runtime_private.scope_value('operation') = 'admin/orders' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders')) OR (gram_runtime_private.scope_value('operation') IN ('admin/reports', 'admin/orders/export', 'admin/overview') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')) OR (gram_runtime_private.scope_value('operation') = 'admin/customers' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND customer->>'phone' = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory/adjust' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('order')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND status = 'awaiting') OR (gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')
    AND ((gram_runtime_private.scope_value('operation') = 'admin/notifications/sweep' AND status='awaiting')
      OR (gram_runtime_private.scope_value('operation') = 'admin/notifications/process' AND id=gram_runtime_private.scope_value('order')))) OR (gram_runtime_private.scope_value('operation') = 'admin/notifications/preview' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner','admin','orders') AND id = gram_runtime_private.scope_value('order')));

CREATE POLICY w02_orders_insert ON public.orders FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('operation') = 'checkout' AND id = gram_runtime_private.scope_value('order') AND user_id IS NOT DISTINCT FROM gram_runtime_private.scope_value('account') AND request_key = gram_runtime_private.scope_value('requestKey') AND request_hash = gram_runtime_private.scope_value('requestHash'));

CREATE POLICY w02_orders_update ON public.orders FOR UPDATE TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND id = gram_runtime_private.scope_value('order')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory/adjust' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('order')))
  WITH CHECK (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND id = gram_runtime_private.scope_value('order'));

CREATE POLICY w02_inventory_select ON public.inventory FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'admin/inventory' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory/adjust' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND id = gram_runtime_private.scope_value('requestKey') AND actor = gram_runtime_private.scope_value('account')));

CREATE POLICY w02_inventory_insert ON public.inventory FOR INSERT TO :"runtime_role"
  WITH CHECK ((gram_runtime_private.scope_value('operation') = 'checkout' AND order_id = gram_runtime_private.scope_value('order') AND actor IS NULL AND kind = 'reservation') OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND order_id = gram_runtime_private.scope_value('order') AND actor = gram_runtime_private.scope_value('account')) OR (gram_runtime_private.scope_value('operation') = 'admin/inventory/adjust' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND product_id = gram_runtime_private.scope_value('resource') AND actor = gram_runtime_private.scope_value('account')) OR (gram_runtime_private.scope_value('operation') = 'admin/product' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory') AND product_id = gram_runtime_private.scope_value('resource') AND actor = gram_runtime_private.scope_value('account') AND kind = 'correction'));

CREATE POLICY w02_audit_select ON public.audit FOR SELECT TO :"runtime_role"
  USING (gram_runtime_private.scope_value('operation') = 'admin/overview' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin'));

CREATE POLICY w02_audit_insert ON public.audit FOR INSERT TO :"runtime_role"
  WITH CHECK ((gram_runtime_private.scope_value('operation') = 'checkout' AND actor = COALESCE(gram_runtime_private.scope_value('account'),'guest') AND action = 'order.created') OR (gram_runtime_private.scope_value('account') IS NOT NULL AND actor = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order', 'admin/product', 'admin/inventory/adjust', 'admin/settings', 'admin/media', 'admin/customers', 'account/privacy/export', 'account/privacy/request', 'auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate', 'admin/notifications/acknowledge', 'admin/notifications/sweep', 'admin/notifications/process')));

CREATE POLICY w02_events_select ON public.events FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'admin/overview' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')) OR (gram_runtime_private.scope_value('operation') = 'admin/privacy/retention-preview' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner') AND created_at < now()-interval '90 days'));

CREATE POLICY w02_events_insert ON public.events FOR INSERT TO :"runtime_role"
  WITH CHECK ((gram_runtime_private.scope_value('operation') = 'events' AND kind IN ('pageview','cart','checkout') AND path IN ('/','/products','/products/detail','/cart','/checkout','/account','/orders','/tracking','/other') AND source IN ('direct','internal','search','social','referral')) OR (gram_runtime_private.scope_value('operation') = 'checkout' AND kind='completed' AND path='/checkout'));

CREATE POLICY w02_rate_limits_select ON public.rate_limits FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'rate-limit' AND key = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'admin/privacy/retention-preview' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner') AND expires_at < now()));

CREATE POLICY w02_rate_limits_insert ON public.rate_limits FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('operation') = 'rate-limit' AND key = gram_runtime_private.scope_value('resource'));

CREATE POLICY w02_rate_limits_update ON public.rate_limits FOR UPDATE TO :"runtime_role"
  USING (gram_runtime_private.scope_value('operation') = 'rate-limit' AND key = gram_runtime_private.scope_value('resource'))
  WITH CHECK (gram_runtime_private.scope_value('operation') = 'rate-limit' AND key = gram_runtime_private.scope_value('resource'));

CREATE POLICY w02_media_select ON public.media FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'media' AND id = gram_runtime_private.scope_value('resource')) OR (gram_runtime_private.scope_value('operation') = 'admin/media' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')));

CREATE POLICY w02_media_insert ON public.media FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('write') = 'true' AND (gram_runtime_private.scope_value('operation') = 'admin/media' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')));

CREATE POLICY w02_carts_select ON public.carts FOR SELECT TO :"runtime_role"
  USING (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('account/cart', 'checkout'));

CREATE POLICY w02_carts_insert ON public.carts FOR INSERT TO :"runtime_role"
  WITH CHECK ((gram_runtime_private.scope_value('write') = 'true' OR gram_runtime_private.scope_value('operation') = 'checkout') AND (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('account/cart', 'checkout')));

CREATE POLICY w02_carts_update ON public.carts FOR UPDATE TO :"runtime_role"
  USING (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('account/cart', 'checkout'))
  WITH CHECK ((gram_runtime_private.scope_value('write') = 'true' OR gram_runtime_private.scope_value('operation') = 'checkout') AND (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('account/cart', 'checkout')));

CREATE POLICY w02_preferences_select ON public.preferences FOR SELECT TO :"runtime_role"
  USING ((user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'account/preferences') OR (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'account/privacy/export'));

CREATE POLICY w02_preferences_insert ON public.preferences FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('write') = 'true' AND (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'account/preferences'));

CREATE POLICY w02_preferences_update ON public.preferences FOR UPDATE TO :"runtime_role"
  USING (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'account/preferences')
  WITH CHECK (gram_runtime_private.scope_value('write') = 'true' AND (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'account/preferences'));

CREATE POLICY w02_customer_notes_select ON public.customer_notes FOR SELECT TO :"runtime_role"
  USING (gram_runtime_private.scope_value('operation') = 'admin/customers' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND phone = gram_runtime_private.scope_value('resource'));

CREATE POLICY w02_customer_notes_insert ON public.customer_notes FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('write') = 'true' AND (gram_runtime_private.scope_value('operation') = 'admin/customers' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND phone = gram_runtime_private.scope_value('resource')));

CREATE POLICY w02_customer_notes_update ON public.customer_notes FOR UPDATE TO :"runtime_role"
  USING (gram_runtime_private.scope_value('operation') = 'admin/customers' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND phone = gram_runtime_private.scope_value('resource'))
  WITH CHECK (gram_runtime_private.scope_value('write') = 'true' AND (gram_runtime_private.scope_value('operation') = 'admin/customers' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND phone = gram_runtime_private.scope_value('resource')));

CREATE POLICY w02_reviews_select ON public.reviews FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'catalog' AND moderation = 'approved') OR (gram_runtime_private.scope_value('operation') = 'account/review' AND user_id = gram_runtime_private.scope_value('account')) OR (gram_runtime_private.scope_value('operation') = 'admin/reviews' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')));

CREATE POLICY w02_reviews_insert ON public.reviews FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('write') = 'true' AND (gram_runtime_private.scope_value('operation') = 'account/review' AND user_id = gram_runtime_private.scope_value('account') AND moderation = 'pending'));

CREATE POLICY w02_reviews_update ON public.reviews FOR UPDATE TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'account/review' AND user_id = gram_runtime_private.scope_value('account')) OR (gram_runtime_private.scope_value('operation') = 'admin/reviews' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')))
  WITH CHECK (gram_runtime_private.scope_value('write') = 'true' AND ((gram_runtime_private.scope_value('operation') = 'account/review' AND user_id = gram_runtime_private.scope_value('account') AND moderation = 'pending') OR (gram_runtime_private.scope_value('operation') = 'admin/reviews' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin'))));

CREATE POLICY w02_shipment_events_select ON public.shipment_events FOR SELECT TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND order_id = gram_runtime_private.scope_value('order')) OR (gram_runtime_private.scope_value('operation') IN ('track', 'account') AND EXISTS (SELECT 1 FROM public.orders scoped_order WHERE scoped_order.id = shipment_events.order_id)));

CREATE POLICY w02_shipment_events_insert ON public.shipment_events FOR INSERT TO :"runtime_role"
  WITH CHECK (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND order_id = gram_runtime_private.scope_value('order') AND actor = gram_runtime_private.scope_value('account'));

CREATE POLICY w02_notification_outbox_select ON public.notification_outbox FOR SELECT TO :"runtime_role"
  USING ((((order_id = gram_runtime_private.scope_value('order') AND (gram_runtime_private.scope_value('operation') = 'checkout' OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders')))) OR (gram_runtime_private.scope_value('operation') = 'checkout' AND product_id IN (SELECT pg_catalog.jsonb_array_elements_text(gram_runtime_private.scope_value('products')::jsonb))) OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND EXISTS (SELECT 1 FROM public.orders scoped_order, LATERAL jsonb_array_elements(scoped_order.items) item WHERE scoped_order.id = gram_runtime_private.scope_value('order') AND item->>'id' = notification_outbox.product_id))) OR (product_id = gram_runtime_private.scope_value('resource') AND (gram_runtime_private.scope_value('operation') IN ('admin/product', 'admin/inventory/adjust')) AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory')) OR (gram_runtime_private.scope_value('operation') IN ('admin/notifications/sweep', 'admin/notifications/process') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin'))) OR (gram_runtime_private.scope_value('operation') IN ('admin/notifications', 'admin/notifications/preview', 'admin/notifications/acknowledge') AND gram_runtime_private.scope_value('account') IS NOT NULL AND (gram_runtime_private.scope_value('operation') = 'admin/notifications' OR id = gram_runtime_private.scope_value('resource')) AND (gram_runtime_private.scope_value('role') IN ('owner', 'admin') OR (gram_runtime_private.scope_value('role') = 'orders' AND kind <> 'low_stock') OR (gram_runtime_private.scope_value('role') = 'inventory' AND kind = 'low_stock'))));

CREATE POLICY w02_notification_outbox_insert ON public.notification_outbox FOR INSERT TO :"runtime_role"
  WITH CHECK (((order_id = gram_runtime_private.scope_value('order') AND (gram_runtime_private.scope_value('operation') = 'checkout' OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders')))) OR (gram_runtime_private.scope_value('operation') = 'checkout' AND product_id IN (SELECT pg_catalog.jsonb_array_elements_text(gram_runtime_private.scope_value('products')::jsonb))) OR (gram_runtime_private.scope_value('operation') IN ('order-work', 'admin/order') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders') AND EXISTS (SELECT 1 FROM public.orders scoped_order, LATERAL jsonb_array_elements(scoped_order.items) item WHERE scoped_order.id = gram_runtime_private.scope_value('order') AND item->>'id' = notification_outbox.product_id))) OR (product_id = gram_runtime_private.scope_value('resource') AND (gram_runtime_private.scope_value('operation') IN ('admin/product', 'admin/inventory/adjust')) AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'inventory')) OR (gram_runtime_private.scope_value('operation') IN ('admin/notifications/sweep', 'admin/notifications/process') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')));

CREATE POLICY w02_notification_outbox_update ON public.notification_outbox FOR UPDATE TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') IN ('admin/notifications/sweep', 'admin/notifications/process') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')) OR (gram_runtime_private.scope_value('operation') IN ('admin/notifications', 'admin/notifications/preview', 'admin/notifications/acknowledge') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders', 'inventory') AND gram_runtime_private.scope_value('operation') = 'admin/notifications/acknowledge'))
  WITH CHECK ((gram_runtime_private.scope_value('operation') IN ('admin/notifications/sweep', 'admin/notifications/process') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin')) OR (gram_runtime_private.scope_value('operation') IN ('admin/notifications', 'admin/notifications/preview', 'admin/notifications/acknowledge') AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin', 'orders', 'inventory') AND gram_runtime_private.scope_value('operation') = 'admin/notifications/acknowledge'));

CREATE POLICY w02_staff_mfa_select ON public.staff_mfa FOR SELECT TO :"runtime_role"
  USING ((user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/login', 'auth/mfa/setup', 'auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate')) OR (gram_runtime_private.scope_value('operation') = 'session' AND EXISTS (SELECT 1 FROM public.sessions s WHERE s.user_id = staff_mfa.user_id AND s.expires_at > now())));

CREATE POLICY w02_staff_mfa_insert ON public.staff_mfa FOR INSERT TO :"runtime_role"
  WITH CHECK (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'auth/mfa/setup');

CREATE POLICY w02_staff_mfa_update ON public.staff_mfa FOR UPDATE TO :"runtime_role"
  USING (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/mfa/setup', 'auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate'))
  WITH CHECK (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/mfa/setup', 'auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate'));

CREATE POLICY w02_mfa_challenges_select ON public.mfa_challenges FOR SELECT TO :"runtime_role"
  USING (((gram_runtime_private.scope_value('operation') IN ('auth/mfa/setup', 'auth/mfa/activate', 'auth/mfa/verify') OR gram_runtime_private.scope_value('operation') = 'auth/logout') AND token_hash = gram_runtime_private.scope_value('challenge')) OR (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/login', 'auth/logout-all', 'auth/mfa/setup', 'auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate')));

CREATE POLICY w02_mfa_challenges_insert ON public.mfa_challenges FOR INSERT TO :"runtime_role"
  WITH CHECK (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'auth/login');

CREATE POLICY w02_mfa_challenges_update ON public.mfa_challenges FOR UPDATE TO :"runtime_role"
  USING (gram_runtime_private.scope_value('operation') IN ('auth/mfa/setup', 'auth/mfa/activate', 'auth/mfa/verify') AND token_hash = gram_runtime_private.scope_value('challenge') AND user_id = gram_runtime_private.scope_value('account'))
  WITH CHECK (gram_runtime_private.scope_value('operation') IN ('auth/mfa/setup', 'auth/mfa/activate', 'auth/mfa/verify') AND token_hash = gram_runtime_private.scope_value('challenge') AND user_id = gram_runtime_private.scope_value('account'));

CREATE POLICY w02_mfa_challenges_delete ON public.mfa_challenges FOR DELETE TO :"runtime_role"
  USING ((gram_runtime_private.scope_value('operation') = 'auth/logout' AND token_hash = gram_runtime_private.scope_value('challenge')) OR (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/login', 'auth/logout-all', 'auth/mfa/setup', 'auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate')));

CREATE POLICY w02_mfa_recovery_codes_select ON public.mfa_recovery_codes FOR SELECT TO :"runtime_role"
  USING (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate'));

CREATE POLICY w02_mfa_recovery_codes_insert ON public.mfa_recovery_codes FOR INSERT TO :"runtime_role"
  WITH CHECK (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate'));

CREATE POLICY w02_mfa_recovery_codes_delete ON public.mfa_recovery_codes FOR DELETE TO :"runtime_role"
  USING (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('auth/mfa/activate', 'auth/mfa/verify', 'auth/mfa/recovery/regenerate'));

CREATE POLICY w02_privacy_requests_select ON public.privacy_requests FOR SELECT TO :"runtime_role"
  USING ((user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') IN ('account/privacy/request', 'account/privacy/requests')) OR (gram_runtime_private.scope_value('operation') = 'admin/privacy/requests' AND gram_runtime_private.scope_value('account') IS NOT NULL AND gram_runtime_private.scope_value('role') IN ('owner', 'admin') AND status = 'requested'));

CREATE POLICY w02_privacy_requests_insert ON public.privacy_requests FOR INSERT TO :"runtime_role"
  WITH CHECK (user_id = gram_runtime_private.scope_value('account') AND gram_runtime_private.scope_value('operation') = 'account/privacy/request' AND status = 'requested');
-- Limited projections for global checkout key collisions and authorized tracking.
CREATE ROLE gram_checkout_collision_reader NOLOGIN NOINHERIT NOSUPERUSER
  NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT USAGE ON SCHEMA public, gram_runtime_private TO gram_checkout_collision_reader;
GRANT EXECUTE ON FUNCTION gram_runtime_private.scope_value(text) TO gram_checkout_collision_reader;
GRANT SELECT (request_key) ON public.orders TO gram_checkout_collision_reader;
CREATE POLICY w02_checkout_key_projection ON public.orders
  FOR SELECT TO gram_checkout_collision_reader
  USING (gram_runtime_private.scope_value('operation') = 'checkout'
    AND request_key = gram_runtime_private.scope_value('requestKey'));
CREATE VIEW gram_runtime_private.checkout_key_collision WITH (security_barrier=true) AS
SELECT CASE WHEN gram_runtime_private.scope_value('operation') = 'checkout'
            AND gram_runtime_private.scope_value('requestKey') IS NOT NULL
       THEN EXISTS (SELECT 1 FROM public.orders WHERE request_key = gram_runtime_private.scope_value('requestKey'))
       END AS occupied;
GRANT CREATE ON SCHEMA gram_runtime_private TO gram_checkout_collision_reader;
GRANT gram_checkout_collision_reader TO CURRENT_USER WITH SET TRUE, INHERIT TRUE GRANTED BY CURRENT_USER;
ALTER VIEW gram_runtime_private.checkout_key_collision OWNER TO gram_checkout_collision_reader;
REVOKE CREATE ON SCHEMA gram_runtime_private FROM gram_checkout_collision_reader;

CREATE ROLE gram_tracking_reader NOLOGIN NOINHERIT NOSUPERUSER
  NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT USAGE ON SCHEMA public, gram_runtime_private TO gram_tracking_reader;
GRANT EXECUTE ON FUNCTION gram_runtime_private.scope_value(text) TO gram_tracking_reader;
GRANT SELECT (id, user_id, token_hash, customer) ON public.orders TO gram_tracking_reader;
GRANT SELECT (order_id, booking_state, updated_at, history, mode, created_at, id)
  ON public.courier_bookings TO gram_tracking_reader;
CREATE POLICY w02_tracking_order ON public.orders FOR SELECT TO gram_tracking_reader
  USING (
    (gram_runtime_private.scope_value('operation') = 'track'
      AND id = gram_runtime_private.scope_value('order')
      AND token_hash = gram_runtime_private.scope_value('orderToken'))
    OR (gram_runtime_private.scope_value('operation') = 'account'
      AND user_id = gram_runtime_private.scope_value('account'))
    OR (gram_runtime_private.scope_value('account') IS NOT NULL AND (
      (gram_runtime_private.scope_value('operation') = 'admin/orders'
        AND gram_runtime_private.scope_value('role') IN ('owner','admin','orders'))
      OR (gram_runtime_private.scope_value('operation') IN ('admin/reports','admin/orders/export','admin/overview')
        AND gram_runtime_private.scope_value('role') IN ('owner','admin'))
      OR (gram_runtime_private.scope_value('operation') = 'admin/customers'
        AND gram_runtime_private.scope_value('role') IN ('owner','admin')
        AND customer->>'phone' = gram_runtime_private.scope_value('resource'))
    ))
  );
CREATE POLICY w02_tracking_booking ON public.courier_bookings FOR SELECT TO gram_tracking_reader
  USING (EXISTS (SELECT 1 FROM public.orders o WHERE o.id = courier_bookings.order_id));
CREATE VIEW gram_runtime_private.tracking_bookings WITH (security_barrier=true) AS
SELECT order_id, booking_state, updated_at, mode, created_at, id,
       CASE WHEN gram_runtime_private.scope_value('operation') IN ('track','account') THEN
         (SELECT COALESCE(jsonb_agg(jsonb_build_object('state', h.value->'state', 'at', h.value->'at')
                   ORDER BY h.position), '[]'::jsonb)
          FROM pg_catalog.jsonb_array_elements(
            CASE WHEN jsonb_typeof(history) = 'array' THEN history ELSE '[]'::jsonb END
          ) WITH ORDINALITY AS h(value, position))
       ELSE '[]'::jsonb END AS history
FROM public.courier_bookings;
GRANT CREATE ON SCHEMA gram_runtime_private TO gram_tracking_reader;
GRANT gram_tracking_reader TO CURRENT_USER WITH SET TRUE, INHERIT TRUE GRANTED BY CURRENT_USER;
ALTER VIEW gram_runtime_private.tracking_bookings OWNER TO gram_tracking_reader;
REVOKE CREATE ON SCHEMA gram_runtime_private FROM gram_tracking_reader;

SELECT DISTINCT format('REVOKE ALL ON %I.%I FROM %I', n.nspname, c.relname, r.rolname)
FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
CROSS JOIN LATERAL aclexplode(c.relacl) a
JOIN pg_roles r ON r.oid = a.grantee
WHERE n.nspname = 'gram_runtime_private'
  AND c.relname IN ('checkout_key_collision','tracking_bookings') AND a.grantee <> c.relowner
\gexec
REVOKE ALL ON gram_runtime_private.checkout_key_collision, gram_runtime_private.tracking_bookings FROM PUBLIC;
GRANT SELECT ON gram_runtime_private.checkout_key_collision, gram_runtime_private.tracking_bookings TO :"runtime_role";
REVOKE gram_tracking_reader FROM CURRENT_USER GRANTED BY CURRENT_USER;
REVOKE gram_checkout_collision_reader FROM CURRENT_USER GRANTED BY CURRENT_USER;

-- Credential hashes are outside the normal application's users column ACL.
-- The read-only projection is available only to the two password flows.
CREATE ROLE gram_password_reader NOLOGIN NOINHERIT NOSUPERUSER
  NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS;
GRANT USAGE ON SCHEMA public, gram_runtime_private TO gram_password_reader;
GRANT EXECUTE ON FUNCTION gram_runtime_private.scope_value(text) TO gram_password_reader;
GRANT SELECT (id, email, name, password, role) ON public.users TO gram_password_reader;
CREATE POLICY w02_password_read ON public.users FOR SELECT TO gram_password_reader
  USING ((gram_runtime_private.scope_value('operation') IN ('auth/login','auth/register')
      AND email = gram_runtime_private.scope_value('email'))
    OR (gram_runtime_private.scope_value('operation') = 'auth/mfa/recovery/regenerate'
      AND id = gram_runtime_private.scope_value('account')));
CREATE VIEW gram_runtime_private.password_accounts WITH (security_barrier=true) AS
SELECT id,email,name,password,role FROM public.users;
GRANT CREATE ON SCHEMA gram_runtime_private TO gram_password_reader;
GRANT gram_password_reader TO CURRENT_USER WITH SET TRUE, INHERIT TRUE GRANTED BY CURRENT_USER;
ALTER VIEW gram_runtime_private.password_accounts OWNER TO gram_password_reader;
REVOKE CREATE ON SCHEMA gram_runtime_private FROM gram_password_reader;
SELECT DISTINCT format('REVOKE ALL ON gram_runtime_private.password_accounts FROM %I', r.rolname)
FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a
JOIN pg_roles r ON r.oid=a.grantee
WHERE c.oid='gram_runtime_private.password_accounts'::regclass AND a.grantee<>c.relowner
\gexec
REVOKE ALL ON gram_runtime_private.password_accounts FROM PUBLIC;
GRANT SELECT ON gram_runtime_private.password_accounts TO :"runtime_role";
REVOKE gram_password_reader FROM CURRENT_USER GRANTED BY CURRENT_USER;

-- Snapshot catalog facts after the exact grants above have been installed.
-- The runtime has read-only access to the operator-owned expected result.
CREATE FUNCTION gram_runtime_private.runtime_access_fingerprint(runtime_login name) RETURNS text
LANGUAGE SQL STABLE SECURITY INVOKER SET search_path = pg_catalog, pg_temp
AS $fingerprint$
  WITH relations AS (
    SELECT c.*, n.nspname
    FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
    WHERE (n.nspname='public' AND c.relkind IN ('r','p','v','S','f'))
       OR (n.nspname='gram_runtime_private' AND c.relname <> 'runtime_access_evidence')
  ), roles AS (
    SELECT r.* FROM pg_roles r
    WHERE r.rolname IN (runtime_login,'anon','authenticated','gram_courier_collision_reader',
      'gram_checkout_collision_reader','gram_tracking_reader','gram_password_reader')
  ), facts AS (
    SELECT 'relation:'||oid AS item,
      jsonb_build_array(nspname,relname,relowner,relacl,relrowsecurity,relforcerowsecurity,
        reloptions,relkind,CASE WHEN relkind='v' THEN pg_get_viewdef(oid) END)::text AS value
    FROM relations
    UNION ALL
    SELECT 'column:'||a.attrelid||':'||a.attnum,
      jsonb_build_array(a.attname,a.atttypid,a.attisdropped,a.attacl)::text
    FROM pg_attribute a JOIN relations c ON c.oid=a.attrelid WHERE a.attnum>0
    UNION ALL
    SELECT 'policy:'||p.oid,
      jsonb_build_array(p.polrelid,p.polname,p.polcmd,p.polpermissive,p.polroles,
        pg_get_expr(p.polqual,p.polrelid),pg_get_expr(p.polwithcheck,p.polrelid))::text
    FROM pg_policy p JOIN relations c ON c.oid=p.polrelid
    UNION ALL
    SELECT 'schema:'||oid, jsonb_build_array(nspname,nspowner,nspacl)::text
    FROM pg_namespace WHERE nspname IN ('public','gram_runtime_private')
    UNION ALL
    SELECT 'database:'||oid, jsonb_build_array(datdba,datacl)::text
    FROM pg_database WHERE datname=current_database()
    UNION ALL
    SELECT 'role:'||oid, jsonb_build_array(rolname,rolsuper,rolinherit,rolcreaterole,
      rolcreatedb,rolcanlogin,rolreplication,rolbypassrls)::text
    FROM roles
    UNION ALL
    SELECT 'membership:'||m.oid, to_jsonb(m)::text FROM pg_auth_members m
    WHERE m.roleid IN (SELECT oid FROM roles) OR m.member IN (SELECT oid FROM roles)
    UNION ALL
    SELECT 'function:'||p.oid, jsonb_build_array(pg_get_functiondef(p.oid),p.proowner,p.proacl)::text
    FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace
    WHERE n.nspname='gram_runtime_private'
  )
  SELECT encode(sha256(convert_to(string_agg(item||':'||value,E'
' ORDER BY item COLLATE "C"),'UTF8')),'hex')
  FROM facts
$fingerprint$;
REVOKE ALL ON FUNCTION gram_runtime_private.runtime_access_fingerprint(name) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION gram_runtime_private.runtime_access_fingerprint(name) TO :"runtime_role";

-- Compute the runtime-specific fingerprint from the confirmed operator login.
SELECT format('CREATE VIEW gram_runtime_private.runtime_access_evidence WITH (security_barrier = true) AS SELECT %L::text AS digest', gram_runtime_private.runtime_access_fingerprint(:'runtime_role'::name))
\gexec
REVOKE ALL ON gram_runtime_private.runtime_access_evidence FROM PUBLIC;
SELECT DISTINCT format('REVOKE ALL ON gram_runtime_private.runtime_access_evidence FROM %I', r.rolname)
FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a JOIN pg_roles r ON r.oid=a.grantee
WHERE c.oid='gram_runtime_private.runtime_access_evidence'::regclass AND a.grantee<>c.relowner
\gexec
GRANT SELECT ON gram_runtime_private.runtime_access_evidence TO :"runtime_role";
