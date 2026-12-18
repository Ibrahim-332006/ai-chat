# AxI: الـ Roadmap وسجل التقدم

> ده ملف ذاكرة المشروع. في أول كل جلسة اقراه، وكمّل من "إحنا فين دلوقتي".
>
> آخر تحديث: 2026-12-18

## إزاي نستخدم الملف ده

- في أول كل جلسة: "اقرا `docs/roadmap.md` وكمّل من الخطوة الجاية".
- بعد كل خطوة بتخلص: حدّث "إحنا فين دلوقتي"، وعلّم الخطوة `[x]` في الـ Roadmap، وزوّد سطر في "سجل الشغل".
- كل قرار معماري كبير يتكتب ADR في `docs/adr/` (الفولدر لسه ماتعملش، وأول واحد هو خطوة A.2).
- الملف ده بيتعدل مع الكود في نفس الـ commit، عشان التاريخ يفضل مظبوط.

## إحنا فين دلوقتي

- **المرحلة:** Phase 2 (Advanced Dual-Mode) / Phase A / خطوة A.8.
- **الـ Branch:** `feat/phase-a-typescript` (متفرّع من `main` عند `72f2a27`).
- **`main`:** فيه Phase A من A.1 لحد A.6 (PR #37، `72f2a27`)، و `feat/search` (PR #36) و `feat/redesign`، وكل الـ checks ✅.
- **الخطوة الجاية:** A.8: تقييم الـ backend framework الحالي (Express) مقارنة بـ Fastify، وتوثيق القرار كـ ADR. A.7 خلصت بالكامل (A.7.1 لحد A.7.5).
- **مستنيين:** مفيش. شغل محمود ماشي لوحده بالتوازي، وإحنا بنكمّل اللي علينا (D-011).

## قواعد الشغل في Phase 2

1. إنت المطوّر اللي بيكتب الكود، والـ agent هو الـ mentor والـ architect: بيشرح ويخطط ويراجع.
2. الـ agent مايعدّلش الكود، ومايثبّتش packages، ومايشغّلش أوامر بتغيّر حاجة غير بموافقتك الصريحة. الاستثناء الوحيد: `docs/roadmap.md` و `docs/adr/`، دول الـ agent بيحدّثهم بنفسه.
3. أي تعديل كود: الـ agent يكتب الكود ويشرح مكانه ووظيفته، وإنت اللي بتحطه وتشغّل الـ tests.
4. كل مفهوم جديد يتشرح قبل ما يتطبق، من الأساسيات للمتقدم.
5. كل مرحلة فرعية ليها Definition of Done: tests ناجحة، وتوثيق، وأسئلة مراجعة بتجاوبها.
6. مفيش انتقال لمرحلة جديدة قبل مراجعة اللي قبلها.
7. قواعد `CLAUDE.md` لسه سارية: لهجة مصرية، ومفيش secrets في git، ومفيش `reset` أو `force push`، و backup قبل أي migration خطيرة.

## سجل الشغل

### Phase 1 (اللي اتبنى قبل كده)

- Backend بـ Node: auth بـ sessions و scrypt، ومحادثات ورسايل في SQLite، و streaming بـ SSE، و regenerate و edit، و rate limit، و validation بـ `zod`.
- AI providers: `auto` و `mock` و `anthropic` و `custom`.
- Attachments (صور و PDF ونصوص) وتصوير بالكاميرا.
- Frontend بـ React و Vite: search (Ctrl+K)، و History، وقايمة المحادثة (rename و pin و export و delete)، و Settings بـ tabs، و login جديدة، و AxI rebrand، و keyboard shortcuts.
- CI على GitHub Actions: lint و format و tests و build.

### 2026-12-11

- مراجعة `feat/search` قبل الـ merge: متقدم على `main` بـ 53 commit ومش متأخر، و lint و format:check ✅، و tests 63/63 (backend) و 92/92 (web) ✅، و build ✅.
- فحص أمان: مفيش secrets ولا ملفات حساسة في الـ commits، و `.gitignore` بيغطي `.env` و `data/`.
- مراجعة `src/db.js`: بس `CREATE TABLE IF NOT EXISTS attachments`، ومفيش `ALTER` ولا `DROP`. آمن.
- Backup للـ database: `data/backups/ai-chat-2026-12-11T09-05-57.db` (integrity ok، وعدد الصفوف مطابق).
- Redesign على `feat/redesign` (كلها tests ✅، والـ web بقى 94 test):
    - `49149ac` الـ composer بقى كارت، ومتوسّط مع اللوجو في المحادثة الفاضية.
    - `64a1f14` rail ظاهر دايمًا على الـ desktop، والـ sidebar بيفتح جنبه.
    - `aacc886` composer أضيق (640px)، و pills، وأيقونة Settings بـ SVG.
    - `a175e7b` كارت عايم للتطبيق (اتجرّب).
    - `b37751d` تنضيف الـ CSS، والـ rail بيعمل scroll في الشبابيك القصيرة.
    - `1ac5021` تحديث الـ README.
    - `40c5db3` رجوع التطبيق للصفحة كلها (الكارت العايم اتشال).
- كتابة تقرير Phase 2 (Architecture و Roadmap)، والموافقة على كل الاقتراحات.
- عمل الملف ده (`32b19eb`).
- merge لـ `feat/search` في `main` من GitHub بـ PR #36 (`e250957`، merge commit).
- merge لـ `feat/redesign` في `main` بـ `--no-ff` (`ca12774`)، بعد ما الـ checks عدّت على النتيجة: root lint و format:check و 63/63 tests، و web lint و 94/94 tests و build ✅. واترفع على `origin/main`.
- `.env.example`: `ANTHROPIC_API_KEY` و `CUSTOM_AI_API_KEY` فاضيين، يعني مفيش مفاتيح حقيقية.
- branch جديد `feat/phase-a-engines` من `main` لبداية Phase A.
- D-010 (محرك Hacking self-hosted) و D-011 (شغلنا الأول، ومحمود بالتوازي) اتسجلوا (`43c700f` و `5e7b3c8`).
- A.1 اتقفل (مسار الرسالة من الـ composer للرد)، و A.2 اتكتب: `docs/adr/0001-engine-architecture.md`.
- اتفاق جديد: الـ agent بيحدّث `docs/roadmap.md` و `docs/adr/` بنفسه، والكود إنت اللي بتحطه.
- A.3 خطوة 1: `src/engines/errors.js` (`EngineError` و `ENGINE_ERROR_CODES`) و 4 tests (`85d77af`). الـ tests 67/67، والـ lint ✅، والـ format سليم في الـ commit (التحذير المحلي كان بسبب CRLF بس).
- A.3 خطوة 2: `src/engines/plain-text.js` (`toPlainText` و `textFile`) و `src/engines/mock.js` (`createMockEngine`) و 3 tests (`4758b53`). الـ tests 70/70، والـ lint والـ format ✅. `src/ai.js` لسه زي ما هو لحد الخطوة 7.
- A.3 خطوة 3: `src/engines/anthropic.js` (`createAnthropicEngine` بـ client متحقن، و `toAnthropic`، وتحويل أخطاء الـ SDK لـ `EngineError`) و 4 tests (`c9725f2`). الـ tests 74/74، والـ lint والـ format ✅.
- A.3 خطوة 4: `src/engines/custom.js` (`createCustomEngine` بـ `fetch` متحقن، و timeout، وأكواد `EngineError`) و 6 tests، و `Response` اتضاف لـ globals في `eslint.config.js` (`9145e23`). الـ tests 80/80، والـ lint والـ format ✅.
- A.3 خطوة 5: `src/engines/registry.js` (`createEngineRegistry` فيه `register` و `get` و `has` و `list`) و 6 tests (`2ae692d`). الـ tests 86/86، والـ lint ✅، والـ format سليم في الـ commit. و `web/eslint.config.js` اتلزق فيه كود بالغلط واترجّع بـ `git restore` قبل أي commit.
- A.3 خطوة 6: `src/engines/index.js` (`buildEngines` و `defaultEngine`، وسلسلة الـ `if` بقت في مكان واحد)، و `src/ai.js` بقى wrapper على الـ registry بنفس الـ signature (Strangler Fig)، و 4 tests (`8722c51`). الـ tests 90/90 (والـ 63 القديمة كلها ناجحة)، والـ lint والـ format ✅.
- A.3 خطوة 7: `pipeReply` في `src/controllers/shared.js` بتبعت الـ `text` events للمتصفح وبترجع الرد كامل عند `done` (و `null` لو المستخدم وقّف)، والـ controllers بقت تستخدم `streamEvents` بدل `streamAI`، و `askAI` فاضلة لـ `POST /messages` و `npm run chat`، و 4 tests في `test/pipe-reply.test.js` (`678542f`). الـ tests 94/94، والـ lint والـ format ✅.
- تنظيف بعد خطوة 7: `src/ai-custom.js` اتمسح (مبقاش حد بيستخدمه، والـ custom engine بقى في `src/engines/custom.js`)، و `README.md` اتحدّث. الـ tests 94/94، والـ lint ✅.
- A.3 خطوة 8: `src/engines/openai-compatible.js` (streaming حقيقي SSE من `/v1/chat/completions`، والرد من غير `[DONE]` بيتحسب ناقص)، و `OPENAI_COMPAT_*` في `config.js` و `.env.example` (قيم فاضية) و `README.md`، و 8 tests (`a4c86c4`). الـ tests 102/102، والـ lint والـ format ✅. لسه مستنية تجربة حقيقية على سيرفر.
- تنظيف: `src/engines/errors.js` و `test/engine-errors.test.js` كانوا ظاهرين `M` بسبب الـ line endings بس (المحتوى زي الـ commit)، فاترجعوا من HEAD، والـ status بقى نضيف. وشجرة `src/engines/` اتضافت في `README.md`.
- A.4: migrations runner في `src/migrations/` (`runner.js` و `001-baseline.js` و `index.js`) وجدول `schema_migrations`، وكل migration جوه transaction لوحده، و `src/db.js` فاضل فيه الـ PRAGMAs ونداء `migrate` بس، و 6 tests (`4925aea`، branch `feat/phase-a-migrations`). Backup قبلها: `data/backups/ai-chat-2026-12-12T05-10-52-before-a4.db`. التجربة الحقيقية: عدد الصفوف ماتغيّرش، و `schema_migrations` فيه `1 baseline` بس، والـ login والرسايل شغالين، و `integrity_check` ok. الـ tests 108/108، والـ lint والـ format ✅.

### 2026-12-12

- A.5 (D-002): migration `002-modes`. التفاصيل:
    - بيضيف `conversations.mode` بقيمة `normal` أو `hacking`، والافتراضي `normal`، وعليه `CHECK`.
    - بيضيف index اسمه `idx_conversations_user_mode`.
    - بيضيف جدول `user_mode_settings`، وفيه تعليمات لكل user ولكل mode.
    - التعليمات المحفوظة اتنسخت لـ `normal`. عمود `users.instructions` فضل موجود، بس الكود بطّل يقرا منه ويكتب فيه.
    - `POST` و `GET /api/conversations` بياخدوا `mode`، والافتراضي `normal`. الـ `hacking` بيرجّع 403 لحد D-003 و D-004، والـ mode الغلط بيرجّع 400.
    - التعليمات بتتقري حسب `conversation.mode`، و `/api/auth/me` شغال على `normal` زي الأول.
    - الـ tests: 6 جداد، والقديمة بتاعة الـ migrations اتحدّثت (`[1, 2]`، والـ migration الفاشل بقى `id: 100`).
    - الـ commit `dc9708a` على branch `feat/phase-a-mode`.
    - Backup قبلها: `data/backups/ai-chat-2026-12-12T17-58-03.db`.
    - التجربة الحقيقية:
        - عدد الصفوف ماتغيّرش (45 محادثة و 232 رسالة).
        - `schema_migrations` فيه `1` و `2`.
        - الـ 45 محادثة بقوا `normal`.
        - التعليمات اتنسخت بالحرف.
        - `integrity_check` ok، ومفيش مشاكل في الـ foreign keys.
        - الواجهة اتجرّبت: المحادثات القديمة، والتعليمات، ورسالة جديدة، و regenerate.
    - الـ tests 114/114، والـ lint والـ format ✅.
- Docs لـ A.5: ADR 0002، و `docs/API.md` (الـ `mode`، و `GET` و `PATCH /api/auth/me` بالـ `instructions`)، وشجرة `src/migrations/` في `README.md`.

### 2026-12-13

- A.6 (تقسيم `App.jsx`): الخطة اتفقنا عليها. التقسيم نقل بس، من غير تغيير في السلوك أو الشكل أو الـ CSS:
    - الملفات في `web/src/` على طول، و commit لكل خطوة فرعية، على branch `feat/phase-a-app-split`.
    - الخطوات: A.6.1 الـ icons، و A.6.2 `useSidebar` و `useHotkeys` و `Rail.jsx`، و A.6.3 `useConversations` و `Sidebar.jsx` و `ConversationList.jsx`، و A.6.4 `useAttachments` و `Composer.jsx` و `MessageList.jsx`، و A.6.5 `useChat` وتنضيف `App.jsx`.
    - شبكة الأمان: `App.test.jsx` لازم يفضل ناجح من غير ما يتغيّر فيه ولا سطر.
    - قرار نقل `isDarkTheme` لـ `theme.js` مستني لحد A.6.5.
- A.6.1: الـ 9 SVG icons اتنقلوا من `App.jsx` لـ `web/src/Icons.jsx`. الـ commit `2dcc857`.
    - الاختبار: tests الـ `web` 94/94، والـ lint والـ build ✅، و tests الـ backend 114/114، والشكل اتجرّب في المتصفح.
- A.6.2: حالة الـ sidebar والـ keyboard shortcuts والـ rail اتنقلوا من `App.jsx`. الـ commit `53ed0f9`.
    - `web/src/useSidebar.js`: `sidebarOpen` و `collapsed` و `isDesktop`، والـ `matchMedia` effect، و `toggleSidebar` و `expandAndSearch` و `openSearch` (بالـ `flushSync` زي ما هم).
    - `web/src/useHotkeys.js`: Ctrl+K و Ctrl+/ بـ listener واحد، والـ handlers في `ref` علشان مايبقاش فيه stale closure. `IS_MAC` اتنقل هنا.
    - `web/src/Rail.jsx`: الـ rail كـ component من غير state، كل حاجة جاياله props.
    - الاختبار: tests الـ `web` 94/94 (و `App.test.jsx` ماتغيّرش)، والـ lint والـ build ✅، و tests الـ backend 114/114.
    - ⚠️ الـ auto-scroll effect (`scrollIntoView` على `[messages]`) اتمسح بالغلط في `53ed0f9`، والـ tests ماكشفتهوش لأن `scrollIntoView` كان mock من غير ما حد يتأكد إنه اتنادى.
- تصليح A.6.2: الـ scroll effect رجع في `App.jsx`، واتضاف test `scrolls to the newest message when a conversation opens`. الـ test فشل قبل التصليح ونجح بعده. الـ commit `9ec95c8`.
    - الاختبار: tests الـ `web` 95/95، والـ lint والـ build ✅، و tests الـ backend 114/114. عدد الـ effects اتراجع: 3 في `App.jsx`، وواحد في `useSidebar.js`، واتنين في `useHotkeys.js` (واحد منهم جديد بيحدّث `handlersRef`، وده جزء من الـ latest-ref pattern)، يعني الخمسة اللي كانوا قبل A.6.2 موجودين كلهم.
    - الدرس: في كل خطوة تقسيم، الفحص يشمل كل `useEffect` اتنقل أو فضل في مكانه.
- A.6.3: قايمة المحادثات والـ sidebar اتنقلوا من `App.jsx`. الـ commit `cf6e61d`.
    - `web/src/useConversations.js`: القايمة والتحميل الأول و `refreshList`، والـ pins، والفلترة والتجميع، و `renameTitle` (بيستخدمها الـ sidebar والـ History). بياخد `activeId` و `search` و `setError` كـ parameters لحد ما ييجي `useChat`.
    - `web/src/ConversationList.jsx`: الـ groups وقايمة كل محادثة، و `editingId` و `editTitle` بقوا local state جوّاه.
    - `web/src/SidebarPanel.jsx`: الـ `<aside>` كله من غير state. الاسم اتغيّر من `Sidebar.jsx` علشان مايتلخبطش مع `sidebar.js` على Windows (الأسماء مش case-sensitive).
    - `App.jsx` نزل لـ 678 سطر (كان 874 قبل الخطوة، و 1087 في الأول).
    - الاختبار: tests الـ `web` 95/95 (و `App.test.jsx` ماتغيّرش)، والـ lint والـ build ✅، و tests الـ backend 114/114. الـ effects: 2 في `App.jsx` (`getMe` والـ scroll)، وواحد في `useConversations.js`، وواحد في `useSidebar.js`، واتنين في `useHotkeys.js`. التجربة في المتصفح حسب تأكيدك.

### 2026-12-14

- A.6.4: الـ composer والـ attachments وقايمة الرسايل اتنقلوا من `App.jsx`. الـ commit `55e9f27`.
    - `web/src/useAttachments.js`: `pending`، ورفع الملفات ومسحها، والكاميرا (`cameraInputRef` و `cameraOpen` و `openCamera` و `takePhoto`). بياخد `setError` كـ parameter. `setPending` بيطلع برّه علشان `send` بيفضّي الملفات وبيرجّعها لو حصل rollback، والحتة دي هتتنقل لـ `useChat` في A.6.5.
    - `web/src/MessageList.jsx`: الرسايل، أو اللوجو لو المحادثة فاضية. `copiedIndex` و `copyReply` بقوا local state جوّاه، والـ error بيطلع لـ App عن طريق `onError`. الـ scroll effect و `bottomRef` اتنقلوا هنا.
    - `web/src/Composer.jsx`: شريط Editing، والملفات المختارة، ونافذة الكاميرا، والـ form. مالوش state، و `fileInputRef` بس اللي جوّاه. بيرجّع Fragment علشان الـ DOM يفضل زي ما هو جوه `<main>`.
    - `onClick={() => onRegenerate()}` مكتوبة كده بقصد، علشان الـ click event مايتبعتش لـ `regenerate` كأنه `editedText`.
    - أول محاولة وقفت عند parsing error (`pickFiles` متعرّفة مرتين)، لأن النسخ القديمة من دوال الملفات و `copyReply` والـ scroll effect كانت لسه في `App.jsx`. اتحلت بمسحها قبل الـ commit.
    - `App.jsx` نزل لـ 465 سطر (كان 678 قبل الخطوة، و 1087 في الأول).
    - الاختبار: tests الـ `web` 95/95 (و `App.test.jsx` ماتغيّرش)، والـ lint والـ build ✅، و tests الـ backend 114/114. الـ effects: واحد في `App.jsx` (`getMe`)، وواحد في `MessageList.jsx` (الـ scroll)، وواحد في `useConversations.js`، وواحد في `useSidebar.js`، واتنين في `useHotkeys.js`. المجموع 6، نفس العدد اللي قبل الخطوة. التجربة في المتصفح حسب تأكيدك.

### 2026-12-15

- A.6.5 (الجزء 1): `isDarkTheme` بقت `export` من `theme.js`، والنسخة اللي كانت في `Auth.jsx` اتشالت. اتضافوا 3 tests ليها في `theme.test.js`. الـ commit `635a2dd`.
    - الاختبار: tests الـ `web` 98/98، والـ lint والـ build ✅، و tests الـ backend 114/114.
- A.6.5 (الجزء 2): المحادثة المفتوحة والإرسال اتنقلوا لـ `web/src/useChat.js`. الـ commit `50f981b`.
    - `useChat`: `messages` و `input` و `sending` و `editingMessage` و `abortRef`، و `canRegenerate` و `canSend`، و `send` و `stop` و `regenerate` و `startEdit` و `cancelEdit`. الجديد حاجتين: `loadConversation` (بتفتح محادثة من غير ما تقفل الـ sidebar)، و `resetChat` (الـ 4 سطور اللي كانت متكررة 3 مرات).
    - `activeId` فضل في `App`، لأن `useConversations` محتاجه و `useChat` محتاج `refreshList`. لو اتنقل جوه `useChat` كان كل hook هيستنى التاني.
    - `setSidebarOpen` فضل برّه `useChat`: `openConversation` و `newConversation` في App بيقفلوا الـ sidebar وبعدين بينادوا الـ hook.
    - `App.jsx` اتكتب من جديد كله بدل المسح سطر بسطر (درس A.6.4)، والـ JSX فضل زي ما هو بالحرف.
    - `App.jsx` نزل لـ 303 سطر (كان 465 قبل الخطوة)، و `useChat.js` 196 سطر.
    - الاختبار: tests الـ `web` 98/98 (و `App.test.jsx` و `Auth.test.jsx` ماتغيّروش)، والـ lint والـ build ✅، و tests الـ backend 114/114. مفيش بواقي في `App.jsx`، و `function isDarkTheme` موجودة في `theme.js` بس. الـ effects: واحد في `App.jsx`، وواحد في `MessageList.jsx`، وواحد في `useConversations.js`، وواحد في `useSidebar.js`، واتنين في `useHotkeys.js`، وصفر في `useChat.js`. المجموع 6 زي ما كان. التجربة في المتصفح حسب تأكيدك.
- ✅ A.6 خلصت: `App.jsx` نزل من 1087 سطر لـ 303، والسلوك ماتغيّرش. الـ commits: `2dcc857` و `53ed0f9` و `9ec95c8` و `cf6e61d` و `55e9f27` و `635a2dd` و `50f981b`.
- Merge لـ Phase A (من A.1 لحد A.6) في `main`: PR #37 من `feat/phase-a-app-split`، والـ merge commit `72f2a27` (نوعه merge commit، علشان الـ hashes المكتوبة في الملف ده والـ ADRs تفضل صح).
    - قبل الـ PR: مفيش `.env` في git غير `.env.example`، ومفيش ملفات `.db` أو backups. السطرين اللي شكلهم secrets طلعوا قيم test وهمية، ومش موجودين في `.env`.
    - الـ CI: `lint-test` و `web` ✅ على `040cf9d` وعلى `72f2a27`.
    - الـ branches كلها فضلت على GitHub، ومفيش حاجة اتمسحت.
- A.7: branch جديد `feat/phase-a-typescript` من `main` عند `72f2a27`.
- A.7 (الخطة): نبدأ بالـ `web` بس، والـ backend يفضل JS لحد ما ييجي قرار لوحده (CommonJS و `node --test` والفرق بين Node 22 في الـ CI و 26 على الجهاز).
    - الخطوات: A.7.1 الإعداد، و A.7.2 `groups.ts`، و A.7.3 `theme.ts` و `prefs.ts`، و A.7.4 `files.ts` و `sidebar.ts`، و A.7.5 ADR 0003.
    - التحويل بـ `git mv` علشان الـ history يفضل مع الملف، والـ tests تفضل `.js` في الأول.
- A.7.1: إعداد TypeScript في `web/` من غير ما يتحوّل ولا ملف. الـ commit `0f81a20`.
    - اتثبّت (بموافقتك) `typescript` `~6.0.3` و `typescript-eslint` `^8.76.0` كـ devDependencies في `web/` بس، و `0 vulnerabilities`. اخترنا 6.0.3 مش 7.0.2 لأن `typescript-eslint` بيدعم لحد `<6.1.0`.
    - `web/tsconfig.json`: `strict` و `noEmit` و `moduleResolution: bundler` و `verbatimModuleSyntax` و `erasableSyntaxOnly`، ومن غير `allowJs`، يعني الفحص على `.ts` بس.
    - `web/src/vite-env.d.ts`: الـ types بتاعة Vite، وكمان بيمنع `TS18003` لحد ما أول ملف يتحوّل.
    - script `typecheck` (`tsc --noEmit`)، وخطوة جديدة في الـ CI بعد الـ lint. ودي مهمة لأن Vite بيشيل الـ types ومابيفحصهاش.
    - `web/eslint.config.js`: block جديد لـ `.ts` و `.tsx` بـ `tseslint.configs.recommended`، والـ block بتاع `.js` و `.jsx` ماتغيّرش.
    - مفيش ولا import مكتوب بـ `.js` في الآخر، يعني `'./groups'` هيلاقي `groups.ts` لوحده.
    - الاختبار: الـ lint والـ typecheck (exit 0) والـ build ✅، و tests الـ `web` 98/98، و `format:check` ✅، و tests الـ backend 114/114. الـ CI على `0f81a20`: `lint-test` و `web` ✅ ومعاهم خطوة `typecheck`.
- A.7.2: `web/src/groups.js` بقى `groups.ts` بـ `git mv`. الـ commit `f1408f9`.
    - git شايفه rename (`R052`)، و `git log --follow` بيوصل لـ `bf337df` اللي اتعمل فيه الملف أول مرة.
    - الـ types: `GROUPS` بقت `as const`، و `GroupLabel` (واحد من الـ 5 labels بس)، و `Dated` و `Group<T>`، و `groupConversations<T extends Dated>` بترجّع الـ conversation بنفس الـ type بتاعها كامل.
    - تعديلين في الكود من غير ما السلوك يتغيّر: `today - day` بقت `today.getTime() - day.getTime()` (TypeScript بيرفض طرح تواريخ، `TS2362`)، و `groups.get(...)!` لأن كل الـ labels موجودة في الـ Map من الأول.
    - `groups.test.js` ماتغيّرش، والـ imports الـ 3 (`groups.test.js` و `History.jsx` و `useConversations.js`) لقوا `groups.ts` لوحدهم.
    - الاختبار: الـ lint والـ typecheck (exit 0) والـ build ✅، و tests الـ `web` 98/98، و tests الـ backend 114/114. الـ CI على `f1408f9`: `lint-test` و `web` ✅. اختبار `'Oldest'` والتجربة في المتصفح حسب تأكيدك.
- A.7.3: `theme.js` و `prefs.js` بقوا TypeScript بـ `git mv`. الـ commit `dc7a7d4`.
    - `theme.ts`: `THEMES` بقت `as const`، و type اسمه `Theme`، و type guard اسمه `isTheme` (`value is Theme`) بدل `THEMES.includes(saved)`. `getTheme` بترجّع `Theme`، و `setTheme` بتاخد `string` لأن اللي بينادوها لسه `.jsx`. الـ `?.` على `matchMedia` فضلت علشان الـ test والـ browsers القديمة.
    - `prefs.ts`: `FontSize` و `Density`، و `PrefValues` مع `keyof` علشان أسماء الـ prefs، و mapped type `[K in PrefName]` بيربط كل pref بالـ type بتاعه، و `getPref<K>` بترجّع الـ type المناسب للاسم، و type guard عام اسمه `isOption`.
    - مفيش `any` ولا `@ts-ignore`، و `theme.test.js` و `prefs.test.js` ماتغيّروش.
    - ⚠️ `theme.js` اتسجّل rename (`R056`)، أما `prefs.js` فاتسجّل `D` و `A`، لأن التشابه 43% وده أقل من الحد الافتراضي بتاع git (50%). git مابيخزّنش الـ renames، هو بيستنتجها، يعني الـ history ماضاعش: `git log --follow -M30% -- web/src/prefs.ts` بيوصل لـ `2da122b`، و `git log -- web/src/prefs.js` شغال. الدرس: لو الملف هيتكتب من جديد بنسبة كبيرة، نعمل commit للـ rename لوحده الأول، وبعده commit للتعديل.
    - الاختبار: الـ lint والـ typecheck (exit 0) والـ build ✅، و tests الـ `web` 98/98، و tests الـ backend 114/114. الـ CI على `dc7a7d4`: `lint-test` و `web` ✅. اختبار `'normal'` والتجربة في المتصفح حسب تأكيدك.

### 2026-12-18

- A.7.4: `files.js` و `sidebar.js` بقوا TypeScript بـ `git mv`. الـ commit `b956e9b`.
    - `files.ts`: `TYPES` بقت `Record<string, string>`، و `Kind` (`'image' | 'pdf' | 'text'`)، و `FileCheckResult` كـ discriminated union (`{ type, kind } | { error }`) عشان `checkFile` ترجّع احتمالين واضحين. `checkFile` بتاخد `File` (الـ DOM type).
    - `sidebar.ts`: `ConversationForExport` (و`Message` و`Attachment` جواها) كـ minimal interface، زي أسلوب `Dated` في `groups.ts` — بس اللي `conversationToMarkdown` محتاجاه فعلاً.
    - مفيش `any` ولا `@ts-ignore`، و `files.test.js` و `sidebar.test.js` ماتغيّروش.
    - الاختبار: الـ typecheck (exit 0) والـ lint والـ build ✅، و tests الـ `web` 99/99، و tests الـ backend 114/114.
- ✅ A.7 خلصت تحويل الملفات (A.7.1 لحد A.7.4). باقي A.7.5 (ADR 0003) بس.
- A.7.5: `docs/adr/0003-typescript-adoption.md` (قرار D-006: TypeScript بالتدريج، ملف ملف، بـ `git mv`، والـ backend يفضل JS لحد قرار لوحده). الـ commit `9d2626b`.
- ✅ A.7 قفلت بالكامل (A.7.1 لحد A.7.5). الخطوة الجاية A.8: تقييم Express مقارنة بـ Fastify.

## حاجات مفتوحة

- [x] merge لـ `feat/search` في `main` (PR #36).
- [x] merge لـ `feat/redesign` في `main` (`ca12774`).
- [x] `CUSTOM_AI_API_KEY` في `.env.example` فاضي.
- [ ] تقرر تسيب `feat/search` و `feat/redesign` و `feat/terminal-chat` (الأخير اتمسح من GitHub) ولا تمسحهم. القرار ده بتاعك إنت.
- [ ] تقرر `CLAUDE.md` يفضل في الـ repo ولا لأ.
- [x] محمود: المحرك self-hosted (D-010).
- [ ] (مؤجّل، شغل محمود) إيه الـ GPU المتاحة؟ مش بيوقف شغلنا (D-011).
- [ ] Hacking Mode لمين في الأول: إنت وفريقك بس، ولا أي حد يسجّل؟
- [ ] فتح PR لـ branches الـ Phase A في `main` (آخرهم `feat/phase-a-mode`).

## القرارات (هتتحول لـ ADRs)

- **D-001 Modular Monolith + Engine Adapters:** backend واحد مقسوم لـ `core/` و `normal/` و `sec/` و `engines/` بحدود صارمة. الاستثناء: محرك الـ Hacking والـ Tool Runner على جهاز محمود، ومعزولين فيزيائيًا.
- **D-002 الـ mode بيتحدد من الـ DB:** من الـ conversation أو الـ engagement المتخزن، مش من الـ request. اتنفّذ في A.5 (`dc9708a`)، والتفاصيل في `docs/adr/0002-conversation-mode.md`.
- **D-003 Step-up auth:** دخول Hacking Mode محتاج TOTP أو WebAuthn وصلاحية (role)، و session أقصر.
- **D-004 التصريح جوه النظام:** Scope enforcement، و Plan / Approve / Execute، و audit log. الموديل مش هو اللي بيقرر الصلاحية.
- **D-005 تأثيرات الانتقال:** Canvas 2D للـ binary rain، و CSS للـ glitch والألوان، و WebGL اختياري بعدين، و crossfade مع `prefers-reduced-motion`.
- **D-006 TypeScript بالتدريج:** يبدأ في Phase A ملف ملف.
- **D-007 الـ DB:** PostgreSQL في الـ production، و SQLite في الـ dev، وأداة migrations حقيقية.
- **D-008 الاتصال:** SSE للـ chat، و WebSocket مع xterm.js للـ terminal.
- **D-009 طريقة الشغل:** إنت بتكتب الكود، والـ agent بيوجّه ويراجع.
- **D-010 محرك الـ Hacking Mode self-hosted:** الموديل بيشتغل على جهاز محمود (vLLM أو Ollama) بـ API متوافق مع OpenAI، ويتربط عن طريق `SecEngineAdapter`. بيانات الـ engagements مابتخرجش لأي مزوّد خارجي. (اتقرر 2026-12-11)
- **D-011 شغلنا الأول، ومحمود بالتوازي:** نكمّل كل اللي مش محتاج جهاز محمود. محرك الـ Hacking هيشتغل على `mock` engine ورا نفس الـ `SecEngineAdapter` لحد ما محمود يجهز، وساعتها التغيير يبقى config بس. (اتقرر 2026-12-11)

## الرؤية

AxI منتجين على نفس الأساس: حساب واحد، و shell واحد، و design system واحد. وتحتهم محركين، وشخصيتين، ونموذجين صلاحيات، ونوعين بيانات.

- **Normal Mode:** مساعد عام بمستوى ChatGPT و Gemini. محوره المحادثة.
- **Hacking Mode:** بيئة أمن سيبراني أخلاقي. محوره الـ Engagement: هدف، وتصريح مكتوب، و scope، وأدوات، و findings، وتقرير.

```text
AxI
├── Normal Mode  → Conversations → Messages, Files, Memory
└── Hacking Mode → Engagements
                    ├── Scope (targets + authorization proof + time window)
                    ├── Sessions (chat + terminal)
                    ├── Tool Runs (planned → approved → executed → logged)
                    ├── Findings (severity, evidence, remediation)
                    └── Report
```

اللي بيميّز المنتج:

1. Scope enforcement حقيقي قبل أي أداة.
2. Plan / Approve / Execute، وكل خطوة متسجلة.
3. Audit trail مايتعدلش.
4. تقرير احترافي بيتولّد من الـ findings.
5. انتقال بين الوضعين ليه هوية.

## الـ Architecture

```text
Browser (React)
  │  HTTPS (SSE for chat, WebSocket for terminal)
  ▼
AxI API (Node)
  ├── core/     auth, sessions, users, audit log, rate limits
  ├── normal/   conversations, messages, files
  ├── sec/      engagements, scope, findings, tool-run approvals
  └── engines/  EngineRegistry → NormalEngineAdapter | SecEngineAdapter
        │                              │
        ▼                              ▼  WireGuard / mTLS
  Anthropic / custom API        Mahmoud's Machine
                                  ├── Sec LLM (OpenAI-compatible API)
                                  └── Tool Runner (sandbox, egress to scope only)
```

### فصل المحركين

- **العقد:** كل محرك بيحقق `stream(messages, options, signal)` وبيرجّع events موحدة: `text` و `tool_call` و `done` و `error`.
- **الـ Routing:** من الـ mode المتخزن في الـ DB.
- **Context isolation:** كل query بتفلتر على الـ mode، ولكل وضع system prompt و memory منفصلين.
- **Credentials:** مفتاح لكل محرك في `.env`.
- **Errors:** codes موحدة (`ENGINE_UNAVAILABLE` و `ENGINE_TIMEOUT` و `SCOPE_VIOLATION`)، و circuit breaker لكل محرك.
- **Rate limits:** buckets لكل user ولكل mode، و quota منفصلة للأدوات.
- **Resources:** queue للأدوات، وحد concurrency، و timeout لكل tool run.
- **محرك جديد:** adapter جديد في `EngineRegistry` و config.

### Mode Switching

- `ModeProvider` (React context) و `data-mode` على `<html>`، و tokens لكل وضع.
- State machine: `idle → leaving → transitioning → entering → idle`.
- واجهة Hacking بتتحمّل بـ `React.lazy` أثناء الـ animation.
- الـ Timeline حوالي 1.5 ثانية، و Esc يتخطاه: 0–300ms الواجهة تبهت، و 200–900ms binary rain، و 700–1100ms glitch وتغيير الـ tokens، و 1000–1500ms واجهة Hacking تظهر. والرجوع بالعكس.
- الأداء: `requestAnimationFrame`، وحد لـ `devicePixelRatio`، ووقف الـ canvas مع `visibilitychange`، والهدف 60fps.

### Normal Mode

اختيار الموديل، و code highlighting، و command palette، و folders و tags، و memory خاصة. وأول خطوة تقنية: تقسيم `App.jsx`.

### Hacking Mode

```text
┌ Status: Engagement │ Scope ✓ │ Engine ● │ Runner ● │ Jobs ┐
├ Rail ┬──── AI Analyst (chat) ────┬── Findings / Scope ──┤
│ Eng. │ Plan card + [Approve]     │ ▲ High  SQLi /login  │
│ list ├──── Terminal (xterm.js) ──┼── Activity timeline ─┤
└──────┴───────────────────────────┴──────────────────────┘
```

- Commands: `/scope` و `/plan` و `/run` و `/finding` و `/report`.
- الهوية: أسود فحمي، ولون إشارة كهرماني أو cyan، و monospace، و scanlines خفيفة، و rain ambient تقدر تقفله.

## الـ Roadmap (6–12 شهر)

علّم `[x]` على كل خطوة تخلص.

### Phase A: Architecture و Foundations (الأسابيع 1–5)

- [x] A.1 تمرين: مسار رسالة واحدة من الـ composer للرد (قراءة بس).
- [x] A.2 أول ADR: `docs/adr/0001-engine-architecture.md`.
- [x] A.3 Engine interface و `EngineRegistry` بدل الـ provider الحالي، مع tests.
- [x] A.4 أداة migrations بدل الـ `ALTER` اليدوي في `db.js` (مع backup).
- [x] A.5 فصل الـ mode في الـ DB.
- [x] A.6 تقسيم `App.jsx` لـ components و hooks.
- [x] A.7 بداية TypeScript على ملفات صغيرة.
- [ ] A.8 تقييم الـ backend framework الحالي مقارنة بـ Fastify (ADR).

هتتعلم: Software architecture، و DB design، و refactoring آمن، و ADRs.

### Phase B: Mode Switching (الأسابيع 5–10)

- [ ] B.1 `ModeProvider` و tokens لكل وضع.
- [ ] B.2 الـ transition state machine.
- [ ] B.3 Binary rain بالـ Canvas 2D.
- [ ] B.4 Glitch بالـ CSS.
- [ ] B.5 زرار الـ Switch و shortcut.
- [ ] B.6 قياس الأداء و reduced-motion.
- [ ] B.7 (اختياري) WebGL shaders أو View Transitions API.

هتتعلم: Canvas، و animation، و state machines، و profiling.

### Phase C: Normal Mode (الأسابيع 8–14، بالتوازي مع B)

- [ ] C.1 اختيار الموديل.
- [ ] C.2 Code highlighting ونسخ الأكواد.
- [ ] C.3 Command palette.
- [ ] C.4 Folders و tags للمحادثات.
- [ ] C.5 Memory خاصة بالـ Normal.

هتتعلم: Frontend architecture، و UX، و server state.

### Phase D: Hacking Mode (الشهور 4–7)

- [ ] D.1 الواجهة المستقلة.
- [ ] D.2 Engagements و Scope والتصريح و step-up auth.
- [ ] D.3 `SecEngineAdapter` على mock engine دلوقتي، ومحرك محمود لما يجهز (config بس).
- [ ] D.4 Tool Runner في sandbox.
- [ ] D.5 الـ Terminal (WebSocket و xterm.js).
- [ ] D.6 Findings والتقرير.

هتتعلم: Security engineering، و WebSockets، و sandboxing، و authorization design.

### Phase E: Advanced AI (الشهور 7–9)

- [ ] E.1 Context management.
- [ ] E.2 Memory system.
- [ ] E.3 Tool calling.
- [ ] E.4 المهام متعددة الخطوات.
- [ ] E.5 تحسين الاستجابة والأداء.

هتتعلم: AI integration و agents.

### Phase F: Security و Testing (مستمرة، والتركيز في الشهور 9–10)

- [ ] F.1 Threat model.
- [ ] F.2 Pentest مصرّح للنظام نفسه.
- [ ] F.3 اختبار عزل المحركين.
- [ ] F.4 Load و stress tests.
- [ ] F.5 مراجعة الصلاحيات وحماية البيانات.

هتتعلم: AppSec و testing.

### Phase G: Production (الشهور 10–12)

- [ ] G.1 PostgreSQL.
- [ ] G.2 Docker و CI/CD.
- [ ] G.3 Monitoring (OpenTelemetry و Prometheus و Grafana).
- [ ] G.4 Backups و disaster recovery.
- [ ] G.5 خطة الـ scaling.

هتتعلم: DevOps و system design.

## المخاطر

1. قانوني وإساءة استخدام: الحل scope موثّق، وموافقة على كل أداة، و audit log، وشروط استخدام.
2. Prompt injection من output الأدوات والمواقع: بيانات مش موثوقة، وماتقدرش تشغّل أدوات.
3. سياسات مزوّدي الموديلات، وجودة الموديلات المحلية.
4. هروب من الـ sandbox أو SSRF.
5. تكلفة الـ GPU.
6. أداء المؤثرات على الأجهزة الضعيفة.
7. حدود SQLite.
8. Scope creep على مطور واحد.

## متطلبات جهاز محمود (مبدئية)

- قرار أول: موديل self-hosted ولا proxy لـ API مستضاف.
- VRAM تقريبي: 7–8B من 8 لـ 16 GB، و 14B حوالي 24 GB، و 32B من 24 لـ 48 GB، و 70B من 80 GB.
- RAM من 64 GB، و NVMe من 1 TB، و Ubuntu LTS.
- Serving: vLLM للـ production، أو Ollama و llama.cpp للتجارب، و API متوافق مع OpenAI (`/v1/chat/completions` بـ streaming، و `/health`).
- Tool Runner على VM أو جهاز منفصل، في VLAN معزولة، و egress للـ scope بس.
- مفيش ports مفتوحة للإنترنت: WireGuard أو mTLS، ومفتاح API بيتغير، و firewall، و logs.

## التوسع

- حوالي 100 user: سيرفر واحد، و Postgres، و Redis.
- حوالي 10 آلاف: API instances ورا load balancer، و Postgres managed، و Redis، و object storage، و CDN.
- أكتر: `sec/` service منفصل، و autoscaling للمحركات، و workers للأدوات، و quotas، و tracing.

## تمرين A.1 (اتقفل، للمراجعة)

1. اقرا `src/ai.js` و `src/ai-custom.js` (اتمسح بعد A.3 خطوة 7، وتقدر تشوفه بـ `git show 99006ab:src/ai-custom.js`)، والـ controller بتاع الـ messages stream.
2. ارسم مسار رسالة واحدة: من Enter في الـ composer لحد أول كلمة من الرد على الشاشة. اكتب كل ملف وكل function.
3. جاوب: لو عايز تضيف محرك تالت، هتعدّل كام ملف؟

ابعت إجابتك للـ agent يراجعها، وبعدها تكتب ADR 0001.

### أسئلة مراجعة لـ Phase A

1. إيه الفرق بين Modular Monolith و Microservices، وليه بدأنا بالأول؟
2. ليه الـ mode بيتحدد من الـ DB مش من الـ request؟
3. يعني إيه Adapter pattern، وإزاي بيخلّي تغيير المحرك سهل؟
4. ليه `CREATE TABLE IF NOT EXISTS` مش كفاية كـ migrations لمشروع كبير؟
5. إيه الفرق بين SSE و WebSocket، وإمتى نستخدم كل واحد؟
