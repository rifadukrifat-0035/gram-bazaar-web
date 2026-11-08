// Correlated read in the same SQL snapshot as the authorized order. Call only
// behind the existing private-token or account ownership predicate.
export const trackingFields = `review_history,
 (SELECT COALESCE(jsonb_agg(jsonb_build_object('booking_state',cb.booking_state,'updated_at',cb.updated_at,'history',cb.history,'mode',cb.mode) ORDER BY cb.created_at,cb.id),'[]'::jsonb) FROM courier_bookings cb WHERE cb.order_id=orders.id) AS tracking_bookings,
 (SELECT COALESCE(jsonb_agg(jsonb_build_object('status',se.detail->>'status','at',se.created_at) ORDER BY se.created_at,se.id),'[]'::jsonb) FROM shipment_events se WHERE se.order_id=orders.id) AS tracking_shipments`;
