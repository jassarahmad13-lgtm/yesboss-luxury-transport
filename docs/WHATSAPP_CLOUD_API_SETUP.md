# YESBOSS WhatsApp Cloud API setup

Inbound webhook endpoint:
`https://dotrvdjesmwsmokyzszp.supabase.co/functions/v1/yesboss-whatsapp-webhook`

The company may connect an eligible existing WhatsApp Business number or a new number registered with WhatsApp Business Platform (Cloud API).

## Meta setup
1. Select/create the company's Meta Business portfolio and a Meta developer app with the WhatsApp product.
2. Add/register the business phone number in WhatsApp Business Platform and complete Meta's required verification.
3. Set the callback URL above and a private verify token in Meta Webhooks; subscribe the WhatsApp Business Account to the `messages` field.
4. Set Supabase Edge Function secrets for `yesboss-whatsapp-webhook`:
   - `WHATSAPP_VERIFY_TOKEN`: exact verify token used in Meta.
   - `WHATSAPP_APP_SECRET`: Meta app secret used to validate X-Hub-Signature-256.
5. Keep access tokens, app secrets and private keys out of chat, source code, GitHub commits and screenshots. A permanent WhatsApp access token is needed for outbound messaging and must be stored as a Supabase secret when that part is enabled.

## Inbound behavior and safeguards
The endpoint verifies Meta's GET challenge and validates POST HMAC signatures. Text, button and interactive messages are staged in `public.whatsapp_inbox` with sender/contact metadata and raw payload. Duplicate Meta message IDs are ignored. Only active office staff can read/update inbox rows.

Incoming messages are staged for office review; they are not silently converted into confirmed bookings. Next step: map the company's real WhatsApp booking format into booking fields and enable office-approved conversion/dispatch. Outbound business-initiated messages may require approved templates and customer opt-in, depending on the messaging window and use case.
