import { query } from "./db";

export async function hasRuntimeTrackingProjection() {
  const { rows } = await query("SELECT pg_catalog.to_regclass('gram_runtime_private.tracking_bookings') IS NOT NULL AS installed");
  return rows[0]?.installed === true;
}
// Correlated read in the same SQL snapshot as the authorized order. Call only
// behind the existing private-token or account ownership predicate.
export const trackingFields = (privateProjection: boolean) => `review_history,
 (SELECT COALESCE(jsonb_agg(jsonb_build_object('booking_state',cb.booking_state,'updated_at',cb.updated_at,'history',cb.history,'mode',cb.mode) ORDER BY cb.created_at,cb.id),'[]'::jsonb) FROM ${privateProjection ? "gram_runtime_private.tracking_bookings" : "public.courier_bookings"} cb WHERE cb.order_id=orders.id) AS tracking_bookings,
 (SELECT COALESCE(jsonb_agg(jsonb_build_object('status',se.detail->>'status','at',se.created_at) ORDER BY se.created_at,se.id),'[]'::jsonb) FROM shipment_events se WHERE se.order_id=orders.id) AS tracking_shipments`;
