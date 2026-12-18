# ADR 0003: اعتماد TypeScript بالتدريج في الـ Frontend

- **الحالة:** مقبول
- **التاريخ:** 2026-12-18
- **مرتبط بـ:** D-006 في `docs/roadmap.md`، وخطوة A.7

## السياق

- المشروع بدأ بالكامل بـ JavaScript (CommonJS في الباك إند، و JS عادي في الـ `web`).
- بعد تقسيم `App.jsx` لـ components و hooks (A.6)، عدد الملفات زاد، واحتياج لأمان النوع (type safety) ظهر في الأماكن اللي فيها منطق مش بسيط (تجميع المحادثات بالتاريخ، اختيار الـ Appearance، التحقق من نوع الملف المرفوع).
- إعادة كتابة المشروع كله لـ TypeScript دفعة واحدة خطر، وهيوقف أي شغل تاني على المشروع لحد ما يخلص.

## القرار

1. TypeScript بتتضاف تدريجيًا، ملف واحد (أو ملفين مرتبطين) في كل خطوة، وبـ `git mv` عشان الـ history يفضل مع الملف.
2. البداية في `web/` بس. الـ backend (`src/`) يفضل CommonJS و JS لحد ما ييجي قرار لوحده، بسبب الفرق بين Node 22 في الـ CI و Node 26 على الجهاز، ومفيش قرار لسه بخصوص أداة التشغيل المناسبة (`ts-node`, `tsx`, `esbuild`, …).
3. `web/tsconfig.json`: `strict` و `noEmit` (الـ build لسه بـ Vite، مش `tsc`) و `moduleResolution: bundler` و `verbatimModuleSyntax` و `erasableSyntaxOnly`، ومن غير `allowJs` — يعني الفحص على ملفات `.ts` بس، والملفات اللي لسه `.js` مابتتفحصش.
4. `npx tsc --noEmit` بقت خطوة في التحقق المحلي والـ CI (`typecheck`)، جنب `lint` و `tests` و `build`.
5. ملفات الاختبار (`*.test.js`) بتفضل `.js` لحد ما التحويل الكامل يخلص؛ مابتتحولش مع كل ملف مصدر.
6. ممنوع `any` أو `@ts-ignore` إلا بسبب موثق في نفس الـ commit.
7. ترتيب التحويل: الملفات المستقلة (utilities) قبل اللي بتعتمد عليها components أو hooks: `groups.ts` ثم `theme.ts`/`prefs.ts` ثم `files.ts`/`sidebar.ts`.

## البدائل اللي اترفضت

- **إعادة كتابة المشروع كله لـ TypeScript دفعة واحدة:** خطر عالي على مشروع شغال، ووقف لأي شغل تاني لحد ما يخلص.
- **JSDoc بدل TypeScript فعلي:** فحص أضعف، ومفيش discriminated unions ولا mapped types ولا generics حقيقية.
- **`allowJs: true` من الأول (فحص كل حاجة فورًا):** هيطلع أخطاء typecheck في عشرات الملفات اللي لسه JS ومش جزء من الخطوة الحالية، ويوقف التقدم.

## النتايج

- **إيجابي:** كل خطوة صغيرة وقابلة للمراجعة والرجوع، ومفيش توقف في باقي الشغل. التحويل كشف أخطاء فعلية وقت العمل (زي قبول `constructor` كـ extension في A.7.4، اتصلح في `ce24453`).
- **سلبي:** فترة انتقالية فيها ملفات `.ts` و `.js` مع بعض، والاستيرادات بين النوعين تحتاج انتباه (أسماء الملفات على Windows مش case-sensitive، زي `Sidebar.jsx` القديم و `sidebar.js`/`sidebar.ts`).

## التنفيذ

- A.7.1: الإعداد (`typescript` و `typescript-eslint` و `tsconfig.json`)، commit `0f81a20`.
- A.7.2: `groups.ts`، commit `f1408f9`.
- A.7.3: `theme.ts` و `prefs.ts`، commit `dc7a7d4`.
- A.7.4: `files.ts` و `sidebar.ts`، commit `b956e9b`.
- القرار ده بيقفل A.7. الخطوة الجاية بعده A.8 (تقييم الـ backend framework الحالي مقارنة بـ Fastify).
