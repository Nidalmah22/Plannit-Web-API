# تشغيل PLANNIT على جهازك

المشروع جزئين: الخادم بمجلد `backend` (منفذ 5000) والواجهة بمجلد `plannit` (منفذ 5173). الملفات اللي بالمجلد الرئيسي (`Dockerfile` و `app.js`) ومجلد `plannit/server` قديمة، لا تشغّلها.

## 1. اللي لازم ينزل مرة وحدة
- [Node.js](https://nodejs.org) نسخة 22.
- [PostgreSQL](https://www.postgresql.org/download/) نسخة 16 أو أحدث. احفظ كلمة السر اللي بتحطها وقت التنصيب (خليها حروف وأرقام بس).
- [Git](https://git-scm.com).

## 2. تنزيل المشروع
```
git clone -b plannit-full https://github.com/Nidalmah22/Plannit-Web-API.git
cd Plannit-Web-API
```
إذا المشروع عندك من قبل: `git checkout plannit-full` وبعدها `git pull`.

## 3. قاعدة البيانات
افتح pgAdmin (بينزل مع PostgreSQL) ونفّذ بـ Query Tool:
```
CREATE DATABASE plannit_db;
```

## 4. الخادم
على ويندوز استعمل PowerShell، وإذا رفض `npm` اكتب `npm.cmd` و `npx.cmd` بدالها.
```
cd backend
npm install
cp .env.example .env
```
افتح `backend/.env` وعبّي:

| السطر | شو تحط |
|---|---|
| `DATABASE_URL` | `postgresql://postgres:كلمة_السر@localhost:5432/plannit_db?schema=public` |
| `JWT_SECRET` | نص عشوائي طويل. ولّده بالأمر: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `CLIENT_URL` | `http://localhost:5173` |
| `GROQ_API_KEY` | مفتاح مجاني من https://console.groq.com/keys |
| `GEMINI_API_KEY` | (احتياط، مستحسن) مفتاح مجاني من https://aistudio.google.com/apikey |

بدون ولا مفتاح ذكاء الموقع بيشتغل بس المحادثة ما بترد. كل واحد بيستعمل مفاتيحه، وملف `.env` ما بينرفع على GitHub.

بعدين:
```
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm start
```
`migrate deploy` بيجهّز الجداول (وإذا عندك قاعدة قديمة بيضيف الجديد بس). `db:seed` بيضيف أقسام الخدمات.

## 5. الواجهة
بنافذة تانية، من مجلد المشروع:
```
cd plannit
npm install
npm run dev
```
افتح http://localhost:5173

## 6. أول تشغيل: الموقع بيكون فاضي
المساعد بيعرض بس الإعلانات الموجودة فعلاً، فلازم تضيف:
1. سجّل حساب **مزود خدمة** من الموقع، وأضف إعلان (بده رابط صورة يبدأ بـ https) وابعته للمراجعة.
2. سجّل حساب **زبون** تاني وخليه للأدمن، وبعدها من مجلد `backend`:
   ```
   npm run admin:promote -- admin@example.com --confirm
   ```
   (بدّل الإيميل بإيميل الحساب.) سجّل خروج ودخول.
3. من حساب الأدمن وافق على الإعلان.
4. سجّل حساب زبون تالت وجرّب: "بدي قاعة باربد، 150 معزوم، ميزانيتي 3000" ثم اضغط «احجز».
5. من حساب المزود اقبل الطلب من «طلبات العملاء».

## إذا صار خطأ
| اللي بتشوفه | السبب |
|---|---|
| تسجيل الدخول ما بيشتغل والخادم شغال | `CLIENT_URL` مش `http://localhost:5173` |
| `Invalid environment configuration` | سطر ناقص أو غلط بـ `backend/.env`، والرسالة بتسميه |
| `P1000` أو `P1001` | كلمة سر قاعدة البيانات غلط أو PostgreSQL مطفي |
| المحادثة ما بترد | ما في مفتاح ذكاء، أو خلصت الحصة المجانية لليوم |
| ما بتطلع بطاقات خدمات | ما في إعلانات موافق عليها بهالقسم والمدينة |

## للنشر على استضافة
حط `TRUST_PROXY=1` و `NODE_ENV=production`، و `CLIENT_URL` رابط الواجهة، و `VITE_BACKEND_URL` (بملف `plannit/.env`) رابط الخادم، وشغّل `npx prisma migrate deploy` على قاعدة الاستضافة.
