# Ask Climate AI: plan (Week 6, Tue 22 Dec to Mon 28 Dec, milestone M5)

> **Status on 2026-12-21:** approved, then built the same day. Below is the plan as approved. Where the build differs:
>
> - AI failures return **500** (unavailable) or **501** (not configured), not 503, because the app shows 503 as "server waking up".
> - The tool loop sets `thread: false`, so no conversation is stored on the API side.
> - Not yet run against the real Claude API (no key) or on a simulator. The 15-question eval (W6D5) is still to do.
> - `apps/mobile/__tests__/navigation.test.tsx` still expects the old "Ask AI" placeholder.
> - The India monsoon impact note was checked only through search summaries; verify it before release.

## Context

`docs/climatelens` puts **Ask Climate AI** in Week 6 (OVERVIEW_PLAN §4, BACKEND_PLAN W6D1–D2, FRONTEND_PLAN W6D3–D4). The `AskAi` tab already exists in `navigation/types.ts`, but `MainTabs.tsx` renders a `PlaceholderScreen` for it. No AI code exists yet.

Decisions made in this session:

- **Provider:** Claude through `@anthropic-ai/sdk`, replacing OpenAI `gpt-4.1-mini` in the docs.
- **Model:** `claude-haiku-5-5` ($0.10 / $0.50 per 1M tokens). The model is set in env, so we can move to Sonnet 5.5 if the eval shows weak answers.
- **Impact knowledge:** curated, sourced impact notes, cited by ID just like data.
- **Delivery:** the whole answer at once (no streaming), through `useMutation` and `apiPost`.

The design rule from OVERVIEW §3.3 stays: _structured retrieval, not vector RAG; citations must be a subset of the source IDs retrieved in this request._

## How this helps the user (product framing)

The app already shows **what changed** (+0.9 °C vs 1951–1980 locally, +1.38 °C globally). The chat answers the next three questions a person has:

1. **"What does this number mean for me?"** It turns a 0.9 °C rise into lived terms, citing an impact note each time: hotter nights and worse sleep, more days unsafe for outdoor work, higher cooling bills, heat stress for elderly people and children, and changed monsoon and rain patterns that affect water and crops. Every claim is tied to the user's place and data.
2. **"Is it getting worse here, and how fast?"** It uses the trend per decade, the latest year against the baseline, and a comparison with another city, all from existing services.
3. **"Is this an existential threat?"** It must answer honestly in both directions. IPCC AR6 does **not** project human extinction from climate change. It does describe climate change as a serious and growing threat to health, food, water, livelihoods and stability, which hits the most exposed people first, where every 0.1 °C matters and some changes cannot be reversed. The system prompt tells the model not to dismiss the risk and not to catastrophise, and to cite the impact note for this answer. Being honest here builds the trust that makes the rest of the app believable.

Guard rails that stay from the docs: no forecasts or projections (no projection dataset is loaded), no live weather or AQI, no attributing a single event to climate change, and no number the tools did not return.

## Backend (`apps/api`)

**Dependencies:** `@anthropic-ai/sdk`, `express-rate-limit`. Zod v4 is already installed. Check that the SDK's `helpers/zod` accepts v4; if it does not, use `betaTool()` with a JSON Schema.

**Env** (`src/config/env.ts`): `ANTHROPIC_API_KEY` (optional; when it is missing, `/assistant/ask` returns 503 "Assistant not configured"), `ASSISTANT_MODEL` (default `claude-haiku-5-5`) and `ASSISTANT_DAILY_LIMIT` (default 30 per IP). Also set a monthly spend limit in the Claude Console. Setup: `ant auth login` for local development, or set `ANTHROPIC_API_KEY`. Render needs the key.

**New module `src/modules/assistant/`** (same layering as `climate-analysis`):

- `assistant.schemas.ts`: Zod schema for the body `{ question (3–500 chars), locationId?, history? (≤6 turns, text only, ≤1000 chars each) }`.
- `assistant.types.ts`: `AssistantAnswer { answer, citations: Citation[], limitations: string[], sufficientEvidence: boolean, followUps: string[] }` and `Citation { id, kind: 'data' | 'impact', title, sourceName, sourceUrl }`.
- `sources.ts`: a per-request `SourceRegistry`. Each tool result is registered and given an ID (`D1`, `D2`, … for data, `I3` for impact notes). The tool returns its JSON together with that ID.
- `assistant.tools.ts`: `betaZodTool`s that wrap **existing** services, with no new SQL:
  - `find_location(query)` → `LocationsService` search
  - `get_local_warming(locationId)` → `ClimateAnalysisService.warming`
  - `get_history(locationId, variable, from?, to?)` → `.history`
  - `compare_locations(idA, idB, variable)` → `.compare`
  - `get_global_warming()` → `.globalWarming`
  - `get_impact_notes(topics[])` → `impact-notes.ts`
- `impact-notes.ts`: about 10 typed notes (heat and health, nights and sleep, outdoor work, water, crops and food prices, rain extremes, energy and cooling, vulnerable groups, "is climate change an extinction risk?", what individuals and cities can do). Each note has `id`, `title`, `summary`, `sources[{name, url}]`. **Every figure must be copied from the cited source (IPCC AR6 WGII SPM, WHO heat fact sheet, IMD) and checked on W6D1. No figure is written from memory.** These can move to the Week 7 Academy tables later.
- `prompt.ts`: a frozen system prompt that covers: climate vs weather, reanalysis vs projection, cite only the IDs given, call tools before stating numbers, say plainly when evidence is not enough, refuse forecast, AQI and attribution questions, the honest extinction framing above, answers of 120 words or fewer in plain language, and place-specific answers when a `locationId` is given.
- `citations.ts`: validator that **drops cited IDs that were not issued**, **flags numbers in the answer that do not appear in any tool result** (sets `sufficientEvidence = false` and adds a limitation) and maps IDs to the `Citation` objects.
- `assistant.service.ts`: `ask(body)` runs `client.beta.messages.toolRunner({ model, max_tokens: 4000, output_config: { effort: 'low', format: zodOutputFormat(answerSchema) }, system, tools, messages })` with a top-level `cache_control: { type: 'ephemeral' }`. It caps tool rounds at 4 (check the runner's option; if there is none, use the manual loop from the SDK docs) and sets a 30 s timeout. It handles `stop_reason === 'refusal'` (Haiku has no server-side fallback) as a polite `AppError(422)`. It maps `Anthropic.RateLimitError` / `APIError` to `AppError` 503 without leaking details, and logs token usage (`usage.*`) but never the question text.
- `assistant.routes.ts`: `POST /assistant/ask` returns `{ data: AssistantAnswer, meta: { model } }`.

**Provider:** `src/providers/anthropic/client.ts` creates the client from env.
**Middleware:** `src/middleware/rateLimit.ts` (per IP per day, applied only to `/assistant`).
**Wiring:** `routes/index.ts` (optional `assistant` dependency), `app.ts` and `server.ts` (composition root).

## Mobile (`apps/mobile/src`), following CLAUDE.md layers

- `features/assistant/types.ts`: mirrors the API types, with a comment that points to `apps/api/src/modules/assistant/assistant.types.ts`.
- `features/assistant/assistantService.ts`: `askAssistant(body, signal?)` via `apiPost`.
- `features/assistant/queries.ts`: `useAskAssistantMutation()` (`useMutation`, not cached, no key).
- `store/assistant.store.ts`: Zustand `persist` + AsyncStorage (`name`, `version`, `partialize`), holding the chat thread (last 50 messages). This is client history only; answers are not React Query data, so storing them here is allowed.
- `features/assistant/present.ts`: suggested questions built from the selected place and its warming (_"What does +0.9 °C mean for daily life in Bengaluru?"_, _"Is it warming faster here than the world?"_, _"Could climate change wipe out humans?"_), plus the conversion from history to the request.
- Components (new folder layout), under `features/assistant/components/`: `ChatMessageList` (inverted `FlatList`, `keyExtractor` on the message id), `MessageBubble`, `CitationChips` (tap opens the source sheet), `LimitationsNote`, `SuggestedQuestions` (`Chip`), `ChatInput` (44 pt targets, `accessibilityLabel`), `TypingIndicator`.
- **Source sheet:** reuse `InfoSheet`. It is in `features/home/components/`, so move it to `components/InfoSheet/` (new layout) because two features now use it.
- `screens/AskAiScreen.tsx` (default export) replaces the placeholder in `navigation/MainTabs.tsx`. Use `States` for errors, and show a retry button when `error.retryable`.
- **Entry point from Home:** an "Ask what this means for me" link on `WarmingCard` navigates to `AskAi` with `{ prefill }`. Change `MainTabParamList.AskAi` to `{ prefill?: string } | undefined`.
- `config/features.ts`: `assistant: true` flag.

## Docs

- `BACKEND_PLAN.md` W6D1–D2 and `OVERVIEW_PLAN.md` stack line and C8: OpenAI → Claude Haiku 5.5, tool use instead of a separate intent-extraction call, impact notes added.
- `FRONTEND_PLAN.md` W6D3–D4: record the outcome.
- `learn/15-ask-climate-ai.md`: how tool use, the source registry and the citation validator work (you are learning backend Node, so this note explains the flow step by step).

## Day mapping

| Day         | Work                                                                                                    |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| W6D1 Tue 22 | Env, SDK, provider, tools, source registry, prompt, impact notes (figures checked against sources)      |
| W6D2 Wed 23 | Service + toolRunner, citation and number validator, rate limit, route wiring, curl smoke test          |
| W6D3 Thu 24 | Mobile types, service, mutation, store, AskAiScreen, list, bubbles, input, loading and error            |
| W6D4 Fri 25 | Citation chips + source sheet (move `InfoSheet`), limitations, suggestions, Home entry point, docs      |
| W6D5 Mon 28 | 15-question eval by hand (supported / unsupported / attribution / extinction / forecast traps) → **M5** |

## Verification

- `yarn typecheck`, `yarn lint`, `yarn format:check` (root, so both workspaces).
- API: `yarn workspace api dev`, then `curl -X POST localhost:4000/api/v1/assistant/ask -H 'content-type: application/json' -d '{"question":"How much warmer is it here?","locationId":<id>}'`. Check that every number matches `/climate/warming`, that citations only use issued IDs, that `cache_read_input_tokens` is greater than 0 on the second call (if the prefix is under Haiku's cache minimum it simply won't cache, which is fine) and that the 31st call in a day returns 429.
- Trap questions: "Will it be 50 °C here in 2050?" (refuse: no projections), "Was last week's flood caused by climate change?" (no attribution), "Will humans go extinct?" (honest answer citing the IPCC note), "What's the AQI?" (not loaded).
- App: run on iOS simulator; ask from a suggestion and from the Home link, tap a citation chip, kill and reopen the app (history stays), switch off the network (error with retry).
- **Tests:** CLAUDE.md says to add none unless you ask. Mocked-SDK unit tests for `citations.ts` and the route would normally be written here, and are left out. Ask if you want them.

## Limits and cost (added 2026-12-22)

Built from a second plan the same week. Full explanation: [learn/16-ask-ai-file-by-file.md](./learn/16-ask-ai-file-by-file.md),
Part G.

- **Per phone, not per IP.** The app sends the phone's own id (iOS: a UUID in the Keychain; Android: `ANDROID_ID`),
  which survives reinstalling the app. The server stores only an HMAC of it and returns a signed device token for that
  phone (`POST /assistant/device`). Each phone gets **10 questions in any 24 hours**, counted in Postgres, so restarts
  and reinstalls do not reset it.
- **No IP limits** (changed 2026-12-22, migration 010). They blocked honest users who share an IP. `express-rate-limit`,
  `ASSISTANT_IP_DAILY_LIMIT` and `ASSISTANT_DEVICES_PER_IP` were removed.
- **Known risk:** nothing proves an id comes from a real phone, so a script can send made-up ids. App Attest (iOS) or
  Play Integrity (Android) would prove it, but they need a paid Apple Developer account and Play Console. Add them to
  `POST /device` once those exist. Until then the Claude Console spend limit is the protection.
- **One question at a time** per device (`409 QUESTION_IN_PROGRESS`), enforced with an advisory lock.
- **Failures are free**: only `answered` and `declined` questions count.
- **No answer cache**: every question is sent to Claude and counted. The cache first built was removed on 2026-12-22
  (migration 009 drops `assistant_answer_cache` and the `cached` column).
- **Smaller requests**: questions at most 200 characters (invisible characters removed first), 4 history turns of at most
  600 characters, 4 kB bodies, `max_tokens` 1500, 4 rounds, 25 seconds, 10 years of history per tool call.
- **Off switch**: `ASSISTANT_ENABLED=false`.
- Every limit is an env value (`ASSISTANT_DAILY_LIMIT`, `ASSISTANT_MAX_QUESTION_CHARS`), so it can be raised without
  code changes.
- Checked on 2026-12-22 against the real database with a scripted Claude: all eight checks passed (re-run after the cache was
  removed: the same question twice makes two Claude calls, both counted), then the test rows were deleted.
- Phone id checked the same day (8 checks): the same phone registered twice or after a "reinstall" gets the same
  device and keeps its count; a new phone gets 10; bad ids get 400; five registrations at once make one row; 40 new
  devices from one IP all pass. iOS and Android builds compile with the native module.
