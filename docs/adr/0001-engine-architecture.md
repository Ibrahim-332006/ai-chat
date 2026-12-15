# ADR 0001: معمارية المحركات (EngineRegistry + Adapters)

- **الحالة:** مقبول
- **التاريخ:** 2026-12-11
- **مرتبط بـ:** D-001 و D-002 و D-010 و D-011 في `docs/roadmap.md`

## السياق

- اختيار المزوّد في `src/ai.js` معمول بسلسلة `if` على `config.ai.provider`، ومتكرر في `askAI` و `streamAI`.
- إضافة محرك جديد بتلمس حوالي 6 ملفات، ومنهم `src/config.js` و `src/ai.js` كل مرة.
- المحرك بيرجّع strings بس، والـ controller هو اللي بيألّف events الـ SSE (`text` و `done` و `error`).
- الـ system prompt واحد وثابت، يعني شخصية واحدة بس.
- الـ streaming في `custom` مش حقيقي: بيستنى الرد كله وبعدين يقطّعه.
- الأخطاء مش موحدة: `AiProviderError` موجود في `custom` بس.
- Phase 2 محتاجة محركين مستقلين (Normal و Hacking)، وبعدين `tool_call`.

## القرار

1. كل محرك هو adapter في `src/engines/`، وبيحقق عقد واحد:

```js
// engine = { id, stream(messages, { system, signal }) }
// stream: async generator بيعمل yield لـ events:
//   { type: 'text', text }
//   { type: 'done' }
//   (بعدين) { type: 'tool_call', name, input }
```

2. الأخطاء: الـ adapter بيرمي `EngineError` بـ code موحد (`ENGINE_UNAVAILABLE` أو `ENGINE_TIMEOUT` أو `ENGINE_BAD_RESPONSE`)، والـ controller بيحوّله لـ `event: error`.
3. `EngineRegistry` في `src/engines/registry.js` فيه `register(engine)` و `get(id)` و `list()`. والـ config بيحدد id المحرك لكل mode.
4. الـ controller بيتكلم مع الـ registry بس، ومايعرفش أسماء المزوّدين.
5. تحويل الرسايل (`toAnthropic` و `toPlainText`) بيتنقل جوه الـ adapter بتاعه.
6. الـ system prompt (الشخصية) برّه المحرك، وبيجي من الـ mode.

## البدائل اللي اترفضت

- **نسيب الـ if-chain:** أسهل دلوقتي، بس كل محرك جديد بيلمس الـ core.
- **مكتبة جاهزة (LangChain أو Vercel AI SDK):** dependency كبيرة، وتحكم أقل في العزل والـ audit. ممكن نرجعلها في Phase E.
- **Microservice لكل محرك:** overhead كبير على مطوّر واحد (D-001).

## النتايج

- **إيجابي:** المحرك الجديد يبقى adapter و register و config بس. كل adapter بيتختبر لوحده، والعزل بين الـ modes بيبقى أسهل.
- **سلبي:** refactor لـ `src/ai.js` والـ controller، وطبقة زيادة. ولازم الـ 63 test الحاليين يفضلوا ناجحين.

## خطة التنفيذ (A.3)

1. `src/engines/errors.js`
2. `src/engines/plain-text.js` و `src/engines/mock.js` (التحويل لنص مشترك بين الـ mock والـ custom)
3. `src/engines/anthropic.js`
4. `src/engines/custom.js` (نفس عقد `{ reply }` الحالي، فالرد بيتقطّع كلمات ومفيش streaming حقيقي)
5. `src/engines/registry.js`
6. `src/engines/index.js` (`buildEngines` و `defaultEngine`)، و `src/ai.js` بقى wrapper على الـ registry بنفس الـ signature (Strangler Fig)، فالـ controller ماتغيّرش.
7. `pipeReply` في `src/controllers/shared.js`، والـ controllers بتقرا الـ events من المحرك مباشرة عن طريق `streamEvents`. `src/ai.js` فاضل فيه `askAI` بس (لـ `POST /messages` و `npm run chat`)، و `src/ai-custom.js` اتمسح.
8. `src/engines/openai-compatible.js`: streaming حقيقي من `/v1/chat/completions` لـ vLLM و Ollama و LM Studio، وده اللي هيتربط بجهاز محمود (D-010 و D-011). الإعدادات `OPENAI_COMPAT_*`، والـ timeout على الرد كله (افتراضي 120 ثانية).

كل خطوة ليها tests، ومفيش انتقال للي بعدها قبل ما الـ tests تنجح.
