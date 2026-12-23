-- Limit authenticated WhatsApp inbox users to review-status updates only.
-- Webhook/service-role processing retains its existing server-side privileges.
REVOKE UPDATE ON TABLE public.whatsapp_inbox FROM authenticated;
REVOKE UPDATE (
  id,
  wa_message_id,
  waba_phone_number_id,
  from_phone,
  contact_name,
  message_type,
  message_text,
  raw_payload,
  received_at,
  processing_status,
  processed_at,
  booking_id
) ON TABLE public.whatsapp_inbox FROM authenticated;
GRANT UPDATE (processing_status, processed_at)
ON TABLE public.whatsapp_inbox TO authenticated;
