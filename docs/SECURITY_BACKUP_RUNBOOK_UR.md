# YESBOSS Security & Backup Runbook (اردو)

یہ دستاویز YESBOSS کے موجودہ Supabase پروجیکٹ کے لیے ہے۔ پاس ورڈ، Service Role Key، Database URL، Firebase Private Key یا WhatsApp Secret کبھی GitHub کوڈ یا ChatGPT پیغام میں نہ رکھیں۔

## 1) Database Access & RLS

- موجودہ جائزے میں تمام 30 Public Tables پر RLS فعال ہے۔
- کسی Public Table میں RLS کے بغیر رسائی نہیں ملی۔
- Customer، Booking، Payroll، Fuel، Finance، Invoice اور Vehicle ریکارڈ پر Row Level Policies نافذ ہیں۔
- `anon` کو Finance، Fuel اور Audit Tables کی نجی رسائی نہیں دی گئی۔
- `company_audit_log` صرف فعال YESBOSS Admin پڑھ سکتا ہے؛ authenticated صارف براہِ راست اس میں INSERT/UPDATE/DELETE نہیں کر سکتا۔

## 2) Company Audit Trail

Admin Dashboard میں **Company Audit Trail** کھول کر تازہ تبدیلیاں دیکھیں۔ یہ ریکارڈ تبدیلی کرنے والے اکاؤنٹ، ٹیبل، وقت، کارروائی اور ریکارڈ کی شناخت محفوظ کرتا ہے۔

Audit coverage میں شامل اہم حصے:
- Profiles، Driver Device Access اور Office Access Requests
- Bookings، Booking Events، Customer CRM اور Customer Requests
- Vehicles، Driver Shifts، Attendance، Leave اور Payroll
- Expenses، Finance Transactions، Fuel Logs، Fuel Transactions، Salik، Platform Trips اور Maintenance
- Invoices اور WhatsApp Inbox

Audit records میں Before/After JSON محفوظ ہوتا ہے۔ Admin UI فون، ای میل، Device ID، Tokens، Passwords اور Secrets کو چھپا کر دکھاتا ہے۔ Database میں اصل audit snapshot بدستور محفوظ ہے، اس لیے Audit Trail تک رسائی صرف Admin کو دیں۔

## 3) SECURITY DEFINER Functions

کچھ RPCs جان بوجھ کر SECURITY DEFINER ہیں کیونکہ انہیں RLS کے اندر محفوظ طریقے سے مخصوص کارروائیاں کرنی ہوتی ہیں۔ موجودہ جائزے میں:
- ان فنکشنز کے لیے `search_path` مقرر ہے۔
- `anon` کو ان پر EXECUTE اجازت نہیں۔
- Admin/Driver RPCs خود `auth.uid()` اور فعال Role چیک کرتے ہیں۔
- `is_staff()` اور `is_yesboss_admin()` صرف فعال پروفائل کی اجازت کا Boolean جواب دیتے ہیں۔

ان RPCs کی EXECUTE اجازت بلاوجہ ختم نہ کریں؛ ایسا کرنے سے Driver Status، Device Approval اور RLS Policies ٹوٹ سکتی ہیں۔

## 4) Leaked Password Protection

Supabase Security Advisor کے مطابق Leaked Password Protection ابھی بند ہے۔ یہ HaveIBeenPwned کی compromised-password فہرست کے خلاف جانچ کرتا ہے اور Supabase Pro یا اس سے اوپر کے پلان پر دستیاب ہے۔

Dashboard میں راستہ:
**Authentication → Sign In / Providers → Email**

اگر پروجیکٹ Pro یا اس سے اوپر ہے تو Leaked Password Protection فعال کریں۔ اگر Free پلان ہے تو یہ سہولت دستیاب نہیں ہوگی؛ متبادل کے طور پر کم از کم 8 حروف، مضبوط Password Complexity، Email Confirmation اور Admin اکاؤنٹس کے لیے MFA استعمال کریں۔

## 5) Database Backups

اس پروجیکٹ کا موجودہ Plan اور Backup Schedule دستیاب Project Metadata سے تصدیق نہیں ہو سکا۔ Supabase Dashboard میں **Database → Backups** کھول کر خود تصدیق کریں۔

Supabase کی موجودہ پالیسی:
- Pro: روزانہ Database Backup، 7 دن کی Retention
- Team: روزانہ Backup، 14 دن
- Enterprise: روزانہ Backup، 30 دن
- Free: خودکار روزانہ Database Backup نہیں؛ دستی Export رکھنا ضروری ہے
- PITR اضافی معاوضے والا اختیار ہے؛ اسے فعال کرنے سے پہلے لاگت دیکھیں۔

### Manual Backup

Free Plan یا اضافی Off-site Copy کے لیے Supabase CLI کے `db dump` کے ذریعے Database Export بنائیں اور اسے encrypted، private storage میں محفوظ کریں۔ Backup کو Public GitHub Repository یا عام chat میں نہ رکھیں۔

### Restore Test

1. Backup کی تاریخ اور فائل کی سالمیت چیک کریں۔
2. Restore پہلے الگ Test Project میں کریں، Production میں نہیں۔
3. Auth settings، Edge Function Secrets، API Keys اور Storage File Contents کو الگ سے محفوظ رکھیں؛ Database Backup اکیلا ان سب کی مکمل کاپی نہیں ہوتا۔
4. Storage میں موجود اصل تصاویر/فائلوں کا الگ Backup رکھیں؛ Database Backup صرف ان کے metadata کو محفوظ کرتا ہے۔
5. Restore کے بعد Login، Booking، Driver Access، Finance اور Audit Trail کے بنیادی ٹیسٹ چلائیں۔

## 6) Production Go-Live سے پہلے

- Supabase Backup Plan اور تازہ Backup کی تاریخ کی تصدیق
- Leaked Password Protection یا Free-plan متبادل Password Rules کی تصدیق
- Admin MFA اور محدود Admin اکاؤنٹس
- Audit Trail میں Profiles، Device Access، Finance اور Fuel کی تبدیلیوں کی جانچ
- Restore Test کی کامیابی
- WhatsApp/Firebase Secrets کو صرف متعلقہ محفوظ Settings میں رکھنا
