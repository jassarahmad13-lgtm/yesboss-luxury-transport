# YESBOSS — لائیو کنکشن سیٹ اپ (اردو)

یہ مرحلہ کوڈ کی تیاری کے بعد کمپنی کے اصل اکاؤنٹس اور ڈیٹا جوڑنے کے لیے ہے۔ کوئی پاس ورڈ، API token، Firebase private key یا WhatsApp secret GitHub کے کوڈ میں شامل نہ کریں۔

## 1) WhatsApp Business Cloud API

YESBOSS کا Webhook پہلے سے Supabase پر Active ہے:

`https://dotrvdjesmwsmokyzszp.supabase.co/functions/v1/yesboss-whatsapp-webhook`

Meta Developers میں WhatsApp Business App کے Webhooks سیکشن میں:

1. Callback URL کے طور پر اوپر والا URL درج کریں۔
2. اپنا منفرد Verify Token بنائیں۔ یہی قدر Supabase Edge Function Secret `WHATSAPP_VERIFY_TOKEN` میں رکھیں۔
3. Meta App Settings سے App Secret حاصل کر کے Supabase Edge Function Secret `WHATSAPP_APP_SECRET` میں رکھیں۔
4. Webhook object `whatsapp_business_account` کے تحت `messages` field کو Subscribe کریں۔
5. کمپنی کے WhatsApp Business نمبر/WABA کو اسی App سے منسلک اور اجازت یافتہ رکھیں۔

Webhook کی تصدیق کے لیے Meta GET challenge بھیجتا ہے؛ آنے والے POST پیغامات کی `X-Hub-Signature-256` دستخط سے جانچ ہوتی ہے۔ دستخط غلط ہو تو پیغام قبول نہیں ہوتا۔

**استعمال کا طریقہ:** آفس اکاؤنٹ میں WhatsApp Inbox کھولیں، پیغامات منتخب کریں، انہیں Bulk Booking Import میں لائیں، ہر بکنگ کا Preview دیکھیں، غلطیاں درست کریں، پھر Import کریں۔ صرف WhatsApp پیغام آنے سے بکنگ خودکار طور پر Confirm نہیں ہوتی۔ Duplicate پیغامات کو دوبارہ بکنگ بننے سے روکنے کا نظام موجود ہے۔

نوٹ: تصویر/ویڈیو/دستاویز کے ساتھ Caption ہو تو Caption Inbox میں آتا ہے۔ بغیر Caption والی میڈیا فائل خود بخود Booking Text نہیں بنتی۔

## 2) Firebase Push Notifications

Android ایپ کا Package ID:

`com.yesboss.luxurytransport`

Firebase Console میں اسی Package ID کے ساتھ Android App بنائیں، پھر:

1. `google-services.json` ڈاؤن لوڈ کریں۔
2. فائل کو Base64 میں تبدیل کر کے GitHub Repository → Settings → Secrets and variables → Actions میں `GOOGLE_SERVICES_JSON_BASE64` نام کا Secret بنائیں۔
3. Firebase Service Account کی مکمل JSON کو Supabase → Edge Functions → Secrets میں `FIREBASE_SERVICE_ACCOUNT_JSON` کے نام سے محفوظ کریں۔
4. وہی نجی مشترکہ Push Secret جو Database Vault میں `yesboss_push_webhook_secret` کے نام سے موجود ہے، Supabase Edge Function Secret `YESBOSS_PUSH_WEBHOOK_SECRET` میں بھی بالکل اسی قدر کے ساتھ رکھیں۔
5. Firebase Config شامل ہونے کے بعد نیا Android Release Build بنائیں۔
6. ایپ فون پر انسٹال کریں، ڈرائیور/آفس اکاؤنٹ سے Sign In کریں اور Notification Permission Allow کریں۔

اس کے بعد ایپ فون کا FCM Token رجسٹر کرے گی۔ بکنگ Assign ہونے یا Status بدلنے پر متعلقہ ڈرائیور اور فعال آفس اسٹاف کو Push Notification بھیجی جا سکتی ہے۔

## 3) حقیقی کمپنی آپریشن شروع کرنے سے پہلے

- کمپنی کی اصل گاڑیاں، Plate Numbers، Vehicle Class اور Registration/Insurance Expiry درج کریں۔
- ڈرائیور پروفائلز اور Vehicle Links مکمل کریں۔
- ہر ڈرائیور کی Shift اور Attendance درج کریں۔
- آفس کی طرف سے ایک آزمائشی بکنگ بنائیں اور Dispatch Board پر Assignment چیک کریں۔
- گاڑی کی رجسٹریشن یا انشورنس کی Expiry درج نہ ہو تو Smart Dispatch اب اس گاڑی کو خودکار Assignment نہیں دے گا۔
- WhatsApp اور Push کے لیے اوپر کے External Secrets/Accounts لازمی ہیں۔

## 4) موجودہ حد

Salik، Uber، Yango اور Bolt کے Live Account APIs خود بخود منسلک نہیں ہیں۔ جہاں اصل کمپنی/پلیٹ فارم کی اجازت، API Access یا اکاؤنٹ Credentials درکار ہوں، وہ حاصل ہونے کے بعد ہی حقیقی Live Integration ممکن ہے۔ ابھی کسی Live Connection کا دعویٰ نہ کریں جب تک اس کا عملی ٹیسٹ کامیاب نہ ہو۔
