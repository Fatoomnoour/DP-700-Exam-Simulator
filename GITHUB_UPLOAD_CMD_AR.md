# رفع المشروع على GitHub باستخدام CMD

## 1) فكّي الضغط

فكّي ملف `DP700-Exam-Simulator-Full-Source.zip`، ثم افتحي مجلد:

`DP700-Exam-Simulator`

من شريط عنوان المجلد اكتبي `cmd` واضغطي Enter لفتح موجه الأوامر داخل المجلد مباشرة.

## 2) ثبّتي المشروع واختبريه محليًا

المطلوب: Node.js 22.13 أو أحدث وGit.

```cmd
node -v
git --version
npm install
npm run dev
```

بعد التشغيل افتحي الرابط المحلي الذي يظهر في نافذة CMD. لإيقاف السيرفر اضغطي `Ctrl + C`.

## 3) أنشئي Repository جديدًا على GitHub

من GitHub اختاري **New repository**، واكتبي مثلًا:

`dp700-exam-simulator`

اتركيه فارغًا: لا تضيفي README أو `.gitignore` أو License؛ هذه الملفات موجودة بالفعل في المشروع.

## 4) ارفعي الكود من CMD

استبدلي `YOUR-USERNAME` باسم حسابك على GitHub:

```cmd
git init
git add .
git commit -m "Initial commit: DP-700 Exam Simulator"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/dp700-exam-simulator.git
git push -u origin main
```

إذا طلب Git تعريف الاسم والإيميل قبل أول Commit:

```cmd
git config --global user.name "Your Name"
git config --global user.email "YOUR-EMAIL@example.com"
git commit -m "Initial commit: DP-700 Exam Simulator"
```

ثم كمّلي أوامر `branch` و`remote` و`push` السابقة.

## لو كان Remote باسم origin موجودًا بالفعل

بدل `git remote add origin ...` استخدمي:

```cmd
git remote set-url origin https://github.com/YOUR-USERNAME/dp700-exam-simulator.git
git push -u origin main
```

## التحديثات القادمة

بعد تعديل المشروع لاحقًا:

```cmd
git add .
git commit -m "Update exam simulator"
git push
```

## ملاحظات مهمة

- لا ترفعي مجلد `node_modules`؛ يتم إنشاؤه تلقائيًا بواسطة `npm install`.
- صور الأسئلة الـ279 موجودة داخل `public/questions`.
- بيانات الأسئلة موجودة داخل `app/questions.json`.
- الحفظ الحالي للتقدم وعلامات المراجعة يعتمد على تخزين المتصفح على الجهاز نفسه.
- لا تضعي كلمات مرور أو Tokens داخل ملفات المشروع أو أوامر Git.
