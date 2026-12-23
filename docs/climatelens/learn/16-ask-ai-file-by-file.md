# Ask Climate AI, file by file (W6)

[15-ask-climate-ai.md](./15-ask-climate-ai.md) explains the idea. This note follows one question through every file, in
the order the code runs. The example throughout: **Kachchh is selected and you tap "What does +0.9 °C mean for daily life
in Kachchh?"**

```
App:    AskAiScreen → queries → assistantService → httpClient
API:    assistant.routes (requireDevice) → assistant.schemas → assistant.service
          ⇄ Claude (prompt + assistant.tools → existing services → DB, stamped by sources, plus impact-notes)
        → citations (checks) → response
App:    queries onSuccess → assistant.store → MessageBubble + CitationChips + LimitationsNote
```

Suggested reading order: `assistant.service.ts` → `assistant.tools.ts` → `sources.ts` → `citations.ts` → `prompt.ts`,
then `AskAiScreen.tsx`.

## Part 0: when the API server starts (once)

**1. `apps/api/src/config/env.ts`: reads settings.** It reads `apps/api/.env` and checks it with Zod. The assistant's
settings are optional, so the rest of the API runs without them:

```ts
ANTHROPIC_API_KEY; // the Claude secret key
ASSISTANT_DEVICE_SECRET; // signs device tokens; without it Ask AI is off
ASSISTANT_ENABLED; // the off switch, default true
ASSISTANT_MODEL; // default claude-haiku-5-5
ASSISTANT_DAILY_LIMIT; // questions per phone per 24 h, default 10
ASSISTANT_MAX_QUESTION_CHARS; // see Part G
```

**2. `apps/api/src/providers/anthropic/client.ts`: creates the Claude client.** `new Anthropic({ apiKey, maxRetries: 1 })`
is the object that makes the HTTPS calls to Claude. In production without a key it returns `null`, which means
"assistant off".

**3. `apps/api/src/server.ts`: connects everything (the composition root).**

```ts
const assistant = anthropic
  ? createAssistantService({
      client: anthropic,
      model,
      locations,
      climate,
      logger,
    })
  : undefined;
```

The assistant is given the **existing** `locations` and `climate` services. That is how it reads the database: through
the same code the Home screen uses, with no new SQL. In production `app.set('trust proxy', 1)` makes `req.ip` the phone's
address and not Render's proxy, so logs show the right address.

**4. `apps/api/src/app.ts` and 5. `apps/api/src/routes/index.ts`: register the URL.**

```ts
app.use('/api/v1/assistant', express.json({ limit: '4kb' })); // app.ts: small bodies only
router.use('/assistant', createAssistantRouter({ availability: assistant }));
```

`availability` is `ready`, `disabled` (off switch) or `not_configured` (no key or no device secret). The router has three
routes: `POST /device`, `GET /quota` and `POST /ask` (Part G).

## Part A: the app sends the question

**6. `apps/mobile/src/screens/AskAiScreen.tsx`: the screen.** It shows the suggested questions and the input. A tap
runs `send()`:

```ts
addMessage({ id, role: 'user', text: question }); // your bubble appears at once
ask.mutate({
  question,
  locationId: selected?.id,
  history: toHistory(messages),
});
```

A question passed from Home (`route.params.prefill`) is put into the input for you to send.

**7. `apps/mobile/src/features/assistant/present.ts`: small pure helpers.**

- `suggestedQuestions()` builds "What does +0.9 °C mean for daily life in Kachchh?".
- `toHistory()` keeps the last 4 messages, each cut to 600 characters. The server remembers nothing, so the app sends
  them every time.
- `askErrorMessage()` and `canRetryAsk()` choose the error text and whether to offer Retry.

**8. `apps/mobile/src/store/assistant.store.ts`: chat history on the phone.** A Zustand store saved to AsyncStorage,
which is why the chat survives a restart. At most 50 messages.

**9. `apps/mobile/src/features/assistant/queries.ts`: the React Query mutation.**

```ts
useMutation({
  mutationFn: body => askAssistant(body),
  onSuccess: answer => addMessage({ role: 'assistant', ...answer }),
});
```

A mutation and not a query: every question is a new paid request, so nothing is cached or retried automatically. It also
gives `isPending` ("Checking the data…") and `isError`.

**10. `apps/mobile/src/features/assistant/assistantService.ts` and 11. `apps/mobile/src/api/httpClient.ts`.**
`apiPost('/assistant/ask', body)` sends:

```json
{
  "question": "What does +0.9 °C mean for daily life in Kachchh?",
  "locationId": 12,
  "history": []
}
```

**12. `apps/mobile/src/features/assistant/types.ts`.** `AskRequest`, `AssistantAnswer`, `Citation` and `ChatMessage`,
copied from the API's types so both sides agree.

## Part B: the API receives it

**13. Limits: guard the bill.** The device token is checked (`requireDevice`) and the question is counted per phone in
Postgres. There are no IP limits. Over a limit, the request gets a 429 and never reaches Claude.
Details in Part G.

**14. `apps/api/src/modules/assistant/assistant.routes.ts`: the endpoint.**

```ts
router.post('/ask', async (req, res) => {
  const body = parseInput(askBodySchema, req.body);   // validate
  if (!service) throw new AppError(501, 'ASSISTANT_NOT_CONFIGURED', ...);   // no key
  const data = await service.ask(body);               // do the work
  res.json({ data, meta: { model: service.model } });
});
```

**15. `apps/api/src/modules/assistant/assistant.schemas.ts` (with `middleware/validate.ts`).** Two Zod schemas:

- `askBodySchema`: what the **app** may send (question 3–200 characters after invisible characters are removed, at most 4 history turns). A bad request gets
  `400` and costs nothing.
- `modelAnswerSchema`: what **Claude** must return (`answer`, `citationIds`, `limitations`, `sufficientEvidence`,
  `followUps`).

## Part C: talking to Claude

**16. `apps/api/src/modules/assistant/assistant.service.ts`: the coordinator.** The most important file.

a) `toMessages()` builds the conversation. The place id goes into the message so Claude knows which place to look up:

```ts
[
  ...history,
  {
    role: 'user',
    content: 'What does +0.9 °C mean...?\n\n(Selected place id: 12)',
  },
];
```

b) `run()` calls Claude through the SDK's tool runner:

```ts
client.beta.messages.toolRunner(
  {
    model: 'claude-haiku-5-5',
    system: SYSTEM_PROMPT, // prompt.ts
    tools: createAssistantTools(deps, sources), // assistant.tools.ts
    messages,
    output_config: { effort: 'low', format: { type: 'json_schema', schema } },
    max_iterations: 4,
    thread: false,
  },
  { signal: AbortSignal.timeout(30_000) }
);
```

The runner does the loop:

```
call Claude → "run get_local_warming({ locationId: 12 })" → runner runs our function → sends the result back
call Claude → "run get_impact_notes({ topics: ['heat_health', 'sleep'] })" → runner runs it → sends it back
call Claude → "done" + the JSON answer
```

It stops after 4 rounds or 25 seconds, and `max_tokens` is 1500. Each round is one billed call. Token usage is logged, the question never is.

c) `ask()` handles the outcome:

- `stop_reason: 'refusal'` → `422 QUESTION_DECLINED`.
- Any SDK error (wrong key, no credit, timeout) → `500 ASSISTANT_UNAVAILABLE`. Not 503: the app shows 503 as "server
  waking up".
- Otherwise: parse the JSON, validate it with `modelAnswerSchema`, then `checkAnswer()` (step 21).

**17. `apps/api/src/modules/assistant/prompt.ts`: the rules.** Get every number from a tool and use it exactly; cite the
`sourceId`; no forecasts, air quality, or blaming one storm on climate change; answer "will humans die out?" honestly
from the survival note; at most 120 words. No dates or names in it, so it is identical on every call and can be cached.

**18. `apps/api/src/modules/assistant/assistant.tools.ts`: the menu Claude orders from.** Each tool has a name, a
description (instructions to Claude), a Zod input schema and a `run` function (our code):

| Tool                 | Calls (existing code)     | Gives Claude                              |
| -------------------- | ------------------------- | ----------------------------------------- |
| `find_location`      | `locations.search()`      | place ids for a name                      |
| `get_local_warming`  | `climate.warming()`       | the Home card numbers (+0.9 °C)           |
| `get_history`        | `climate.history()`       | yearly values and the trend per decade    |
| `compare_locations`  | `climate.compare()`       | two places side by side (1991–2020 basis) |
| `get_global_warming` | `climate.globalWarming()` | the whole world (vs 1850–1900)            |
| `get_impact_notes`   | `impact-notes.ts`         | what warming means for daily life         |

- Claude never runs code. It sends a name and an input; the SDK checks the input against the Zod schema, then calls
  `run`.
- Rounding matches the Home card (`roundTo(change, 1)`), so chat and card show the same numbers.
- `safely()`: a failed tool gives Claude a safe message ("This data is not available right now"), never a database
  error.
- Every result goes through `sources.addData(...)`, which gives it an ID.

**19. `apps/api/src/modules/assistant/sources.ts`: the receipt book for one request.** Created new for every question:

```ts
addData(source, result); // gives "D1", "D2"…; keeps title, source name and URL; returns '{"sourceId":"D1",...}'
addNote(citation, text); // impact notes keep their fixed IDs ("I1"…)
get(id); // look an ID up later
texts(); // everything shown to Claude, for the number check
```

Claude only ever sees `"sourceId": "D1"`. The real name and URL stay on the server.

**20. `apps/api/src/modules/assistant/impact-notes.ts`: what warming means for people.** Ten notes (I1–I10): heat and
health, sleep, outdoor work, water, food, monsoon (India), cooling costs, who is most at risk, human survival, what
people can do. Every figure is copied from its source (WHO, IPCC, IEA, a published sleep study, the MoES report).
Claude can only say what these notes say.

## Part D: checking Claude's answer

**21. `apps/api/src/modules/assistant/citations.ts` (`checkAnswer()`).** Claude's raw reply:

```json
{
  "answer": "Kachchh is 0.9 °C warmer than in 1951–1980 [D1]...",
  "citationIds": ["D1", "I1", "D99"]
}
```

1. **Removes `[D1]` tags** from the text; sources are shown as chips.
2. **Drops IDs that were never issued** in this request: `D99` goes. So does a real note such as `I2` if Claude did not
   fetch it this time.
3. **Checks numbers.** `numbersIn()` collects the numbers in the question and in every tool result into a `Set` (the
   allowed numbers). Every number in the answer must be in that set. One that is not (Claude wrote "48 °C" and no tool
   returned 48) sets `sufficientEvidence: false` and adds the limitation "Some numbers in this answer could not be
   checked against the loaded data." The answer is still shown, with that warning.
4. **Turns IDs into citations**: `D1` → `{ title, sourceName: "NASA GISS", sourceUrl }`.

The number check proves a number exists somewhere in the data, not that it is used correctly ("27 °C warmer" passes if
27 °C was the recent temperature). That is what the 15-question eval is for.

**22. `apps/api/src/modules/assistant/assistant.types.ts`.** The final shape (`AssistantAnswer`, `Citation`). The route
sends `{ data: { answer, citations, limitations, sufficientEvidence, followUps }, meta: { model } }`.

## Part E: the app shows the answer

`httpClient.ts` unwraps `{ data, meta }`, `queries.ts` runs `onSuccess` and saves the answer in `assistant.store.ts`,
and `AskAiScreen.tsx` re-renders. The components live in `apps/mobile/src/features/assistant/components/`:

| Folder                | Shows                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------- |
| `ChatMessageList/`    | the list (an inverted `FlatList`, so the newest message stays at the bottom)            |
| `MessageBubble/`      | green bubble for you, white bubble for the answer                                       |
| `LimitationsNote/`    | the red "cannot fully answer" line and the limitations                                  |
| `CitationChips/`      | the "Sources" chips                                                                     |
| `CitationSheet/`      | opens on a chip tap: source name and link (reuses `components/InfoSheet/InfoSheet.tsx`) |
| `SuggestedQuestions/` | the follow-up questions under the answer                                                |
| `TypingIndicator/`    | "Checking the data…" while waiting                                                      |
| `ChatInput/`          | the text box and send button                                                            |

## Part F: when something goes wrong

| Problem                       | Caught in                            | Status / code                      | The app shows                                            |
| ----------------------------- | ------------------------------------ | ---------------------------------- | -------------------------------------------------------- |
| 10 questions used             | `assistant.service.ts`               | 429 `DAILY_LIMIT_REACHED`          | the note with the reset time, in place of the input      |
| A question still running      | `assistant.service.ts`               | 409 `QUESTION_IN_PROGRESS`         | "Your last question is still being answered…" with Retry |
| Bad or missing device token   | `assistant.service.ts`               | 401 `DEVICE_TOKEN_INVALID`         | nothing: the app gets a new token and asks again         |
| Phone id missing or bad       | `queries.ts`, `assistant.schemas.ts` | `DEVICE_ID_UNAVAILABLE` (app), 400 | "Ask AI could not identify this phone."                  |
| Body over 4 kB                | `app.ts`                             | 413                                | "request entity too large"                               |
| Ask AI switched off           | `assistant.routes.ts`                | 501 `ASSISTANT_DISABLED`           | "Ask AI is turned off for now."                          |
| Bad request                   | `assistant.schemas.ts`               | 400 `VALIDATION_ERROR`             | the field message                                        |
| No key on the server          | `assistant.routes.ts`                | 501 `ASSISTANT_NOT_CONFIGURED`     | "The assistant is not set up on this server yet."        |
| Wrong key, no credit, timeout | `assistant.service.ts`               | 500 `ASSISTANT_UNAVAILABLE`        | "Something went wrong…" with Retry                       |
| Claude declines               | `assistant.service.ts`               | 422 `QUESTION_DECLINED`            | "I cannot help with that question"                       |
| Old server without the route  | `errorHandler.ts`                    | 404 `NOT_FOUND`                    | "Route … not found" (restart the API)                    |

`apps/mobile/src/api/errorMapper.ts` turns each into an `ApiError`; `present.ts` picks the message and whether to
offer Retry.

## Part G: limits and cost controls

The app has no login, so the server counts questions **per phone**, in Postgres, over a rolling 24 hours. There are no
IP limits: many people share one IP (office Wi-Fi, mobile carriers), so an IP limit blocks honest users. All the
numbers below come from env and can be raised without code changes.

### Step 1: the phone's own id (native module `DeviceId`)

The phone needs an id that stays the same when the app is deleted and installed again. Otherwise a reinstall would give
10 new questions.

| Platform | Where the id comes from                                                                                                                                                                | File                                                                                  |
| -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| iOS      | A random UUID made once and saved in the **Keychain**. Keychain items stay on the phone after the app is deleted. `ThisDeviceOnly`: never synced to iCloud or copied to another phone. | `apps/mobile/ios/ReactNativeDemo/RCTDeviceId.mm`                                      |
| Android  | `ANDROID_ID`: the same for this app and this user until a factory reset, also after a reinstall.                                                                                       | `apps/mobile/android/app/src/main/java/com/climatelens/ai/deviceid/DeviceIdModule.kt` |

JavaScript reaches both through one **Turbo Native Module**:

- `apps/mobile/src/specs/NativeDeviceId.ts` is the spec: `getDeviceId(): Promise<string>`;
- `codegenConfig` in `apps/mobile/package.json` tells React Native's codegen to turn the spec into the native
  `NativeDeviceIdSpec` that both native files implement;
- `DeviceIdPackage.kt` registers the module on Android (`MainApplication.kt`), and `modulesProvider` registers it on iOS.

### Step 2: register the phone (`queries.ts` → `POST /assistant/device`)

```ts
// apps/mobile/src/features/assistant/queries.ts
const token = await registerDevice(await readDevice()); // { platform: 'ios', deviceId: '3f2a…' }
setDeviceToken(token); // saved in assistant.store.ts (AsyncStorage)
```

On the server:

1. `registerBodySchema` (`assistant.schemas.ts`) checks the shape of the id: a UUID on iOS, 16 hex characters on Android.
   Anything else → `400`.
2. `hashHardwareId` (`deviceToken.ts`) turns it into `HMAC-SHA256(ASSISTANT_DEVICE_SECRET, "hardware:<platform>:<id>")`.
   Only this hash is stored, never the id itself.
3. `findOrCreateDevice` (`assistant.repository.ts`) runs one statement:

   ```sql
   INSERT INTO assistant_devices (id, platform, hardware_hash) VALUES ($1, $2, $3)
   ON CONFLICT (hardware_hash) DO UPDATE SET hardware_hash = EXCLUDED.hardware_hash
   RETURNING id
   ```

   A new phone gets a new row. A phone the server knows (a reinstall, or two registrations at the same moment) gets its
   **existing** row back, with its questions already used.

4. `issueToken` signs that row's id: `v1.<device row id>.<HMAC>`. The app sends it as the `X-Device-Token` header from
   then on.

### Step 3: every request (`requireDevice` in `assistant.routes.ts`)

`verifyDevice()` recomputes the token's signature, compares it in constant time, and checks the row exists. A made-up
or edited token gets `401 DEVICE_TOKEN_INVALID`. The app then registers again with the same phone id, so it gets the
same device back and the count is not reset.

### One question, step by step (`assistant.service.ts` `ask()`)

```
reserve()   ── a question still running ──▶ 409 QUESTION_IN_PROGRESS
   │        ── 10 counted in 24 h ────────▶ 429 DAILY_LIMIT_REACHED
   │ ok: a "pending" row is saved
Claude      ──▶ finish(): answered / declined (counted) or failed (not counted), with token usage
```

- **`reserve()`** (`assistant.repository.ts`) runs in one transaction with `pg_advisory_xact_lock` on the device id.
  Two questions sent at the same moment wait for each other, so both cannot see "9 used" and both go through. A
  `pending` row less than 60 seconds old means "one is already running".
- **Counted** means `answered` or `declined` (both cost money). A `failed` question (Claude error, timeout, bad
  output) is not counted, so the user does not lose a question for our failure.
- **No answer cache.** Every question goes to Claude and is counted, even the same question twice.
- **The quota** (`quota.ts`): `remaining = limit − counted in the last 24 h`. `resetsAt` = the oldest counted question
  - 24 h: the moment one more question becomes available. It is rolling, not midnight.

### The limits

| Limit                             | Value (env)                                          |
| --------------------------------- | ---------------------------------------------------- |
| Questions per phone, rolling 24 h | 10 (`ASSISTANT_DAILY_LIMIT`)                         |
| Question length                   | 200 characters (`ASSISTANT_MAX_QUESTION_CHARS`)      |
| History sent back                 | 4 turns, each at most 600 characters                 |
| Request body on `/assistant`      | 4 kB (`app.ts`), else `413`                          |
| Claude answer budget              | `max_tokens` 1500, 4 rounds, 25 seconds              |
| Off switch                        | `ASSISTANT_ENABLED=false` → `501 ASSISTANT_DISABLED` |

Control characters and invisible characters (zero-width spaces, direction marks) are removed from the question before
its length is checked (`cleanText` in `assistant.schemas.ts`), so they cannot hide text or pad a question.

### The known risk

Nothing proves that an id really comes from a phone. A script can send made-up UUIDs and get 10 questions for each.
Proving it needs Apple App Attest (paid Apple Developer account) or Google Play Integrity (Play Console), which the
project does not have yet; either one can be added later to `POST /device`. Until then the protection against that is
the **monthly spend limit in the Claude Console**.

### In the app

- `useAssistantQuotaQuery(token)` calls `GET /assistant/quota` (only once the device has a token) and the header shows
  "7 of 10 questions left today" (`quotaText`).
- After every question the mutation invalidates the quota, so the line updates.
- `ChatInput` stops typing at `maxQuestionLength` (from the server, 200 by default) and shows a counter, red near the
  end.
- At 0 the input is replaced by `QuotaReachedNote`: "You have used your 10 questions for today. More questions at
  14:05." (`resetText`, in the phone's own time zone).
- If the native module is missing or fails, the app shows "Ask AI could not identify this phone."
  (`DEVICE_ID_UNAVAILABLE`).

### Tables (migrations 008, 009 and 010)

`assistant_devices` (id, platform, hardware_hash) and `assistant_requests` (device, status, token counts). No question
text is stored.

- 008 made the tables;
- 009 dropped the answer cache;
- 010 dropped `ip_hash`, added `platform` and `hardware_hash` (unique), and deleted the earlier test devices.

An applied migration is never edited (the runner checks its checksum), so each change is a new file. Clean-up on
startup removes request rows older than 30 days and marks `pending` rows older than 10 minutes as `failed`.
