# ADR 0002: الـ mode متخزن على المحادثة، وإعدادات لكل mode

- **الحالة:** مقبول
- **التاريخ:** 2026-12-12
- **مرتبط بـ:** D-002 و D-003 و D-004 في `docs/roadmap.md`، و ADR 0001

## السياق

- AxI فيه وضعين (Normal و Hacking)، ولكل وضع محرك وشخصية وبيانات منفصلة.
- قبل A.5 المحادثات ماكانش ليها mode، والتعليمات كانت عمود واحد في `users.instructions`.
- D-002 بيقول إن الـ mode يتقري من الـ DB مش من الـ request، علشان العميل مايقدرش يغيّر وضع محادثة موجودة.

## القرار

1. `conversations.mode` عليه `CHECK (mode IN ('normal', 'hacking'))`، والافتراضي `normal`، ومعاه index على `(user_id, mode, updated_at)`. الـ mode بيتحدد وقت الإنشاء ومابيتغيّرش.
2. القايمة بتعرض mode واحد بس (`?mode=`، والافتراضي `normal`)، فالوضعين مابيتخلطوش (context isolation).
3. جدول `user_mode_settings (user_id, mode, instructions, updated_at)`، والمفتاح `(user_id, mode)`، ومعاه `ON DELETE CASCADE`. الكتابة بتتعمل بـ upsert.
4. الرسايل والـ regenerate بيقروا التعليمات حسب `conversation.mode` المتخزن.
5. `hacking` بيرجّع 403 `hacking mode is not enabled yet` لحد ما D-003 و D-004 يتنفّذوا، والـ mode الغلط بيرجّع 400.
6. `/api/auth/me` (الـ GET والـ PATCH) فضل زي ما هو على تعليمات `normal`، فالـ Frontend ماتغيّرش.
7. `users.instructions` فضل موجود كـ legacy، بس مابقاش حد بيقرا منه أو يكتب فيه. مسحه يبقى في migration لوحده وبموافقة.

## البدائل اللي اترفضت

- **الـ mode من الـ request:** أي عميل يقدر يبعت `hacking` على محادثة normal، وده ضد D-002.
- **عمود لكل mode في `users`:** كل إعداد أو mode جديد هيحتاج `ALTER`.
- **مسح `users.instructions` في نفس الـ migration:** ده مسح بيانات، ومايتعملش غير بموافقة وفي خطوة لوحده.
- **جدول محادثات لكل mode:** تكرار في الـ schema والكود.

## النتايج

- **إيجابي:** Phase B تقدر تضيف `engineFor(conversation.mode)` وشخصية لكل mode من غير migration جديد للمحادثات، وأي إعداد جديد لكل mode يبقى عمود في `user_mode_settings`.
- **سلبي:** `users.instructions` هيفضل فيه نسخة قديمة لحد ما يتمسح. ومحادثات `hacking` ماينفعش تتعمل من الـ API دلوقتي، فالـ tests بتعملها من الـ store مباشرة.

## التنفيذ

- A.5: migration `src/migrations/002-modes.js` و commit `dc9708a` على branch `feat/phase-a-mode`.
