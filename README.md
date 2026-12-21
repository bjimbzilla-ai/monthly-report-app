# মাসিক সাংগঠনিক রিপোর্ট অ্যাপ

এই প্যাকেজটি আপলোড করা সংশোধিত Excel ফাইল `রিপোর্ট ফরমÑ(1).xlsx`-এর `survey`, `choices` ও `settings` শিট অনুসারে আপডেট করা হয়েছে।

## এই সংস্করণে
- Excel-এর সব ৬৭০টি survey row এবং ২,৩২০টি choice option এমবেড করা হয়েছে।
- সাংগঠনিক স্তর, বিভাগ, উপজেলা, ইউনিয়ন/পৌরসভা, ওয়ার্ড ও ইউনিটভিত্তিক ফর্ম।
- Supabase ইমেইল/পাসওয়ার্ড লগইন।
- Admin, Manager ও Reporter ভূমিকা এবং scope-ভিত্তিক প্রবেশাধিকার।
- কেন্দ্রীয় Supabase ডেটাবেজে রিপোর্ট জমা, দেখা, সম্পাদনা ও মুছে ফেলা (RLS নীতির অধীনে)।
- A4 প্রিন্ট এবং ব্রাউজারের Print > Save as PDF।
- Admin-এর জন্য ব্যবহারকারী তৈরি, সম্পাদনা ও সক্রিয়/নিষ্ক্রিয় করার ব্যবস্থা।

## লাইভ করার আগে প্রয়োজনীয় সেটআপ
1. Supabase Dashboard-এ `supabase/schema.sql` রান করুন।
2. `index.html`-এ থাকা Supabase Project URL ও publishable/anon key আপনার প্রকল্পের সঙ্গে মিলিয়ে নিন।
3. Authentication থেকে ব্যবহারকারী তৈরি করে `profiles` টেবিলে role ও scope নির্ধারণ করুন।
4. Admin-এর ব্যবহারকারী ব্যবস্থাপনা চালাতে `manage-user` Edge Function deploy করুন এবং Supabase server-side secret-এ `SUPABASE_SERVICE_ROLE_KEY` রাখুন।
5. `index.html` এবং `supabase` ফোল্ডারসহ প্রজেক্টটি Netlify, Vercel বা GitHub Pages-এ প্রকাশ করুন।

## নিরাপত্তা
- Frontend-এ কখনো `service_role` key রাখবেন না।
- RLS এবং Admin/Manager/Reporter scope টেস্ট না করে বাস্তব রিপোর্ট সংগ্রহ শুরু করবেন না।
- Supabase URL ও publishable/anon key এই প্যাকেজে আগের ZIP থেকে রাখা হয়েছে; প্রকাশের আগে নিজের প্রকল্পের তথ্য নিশ্চিত করুন।

বিস্তারিত SQL ও Edge Function ফাইল `supabase/` ফোল্ডারে রয়েছে।
