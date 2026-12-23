# 15. Ask Climate AI: how one question travels through the backend

## The problem

A language model writes fluent text, including fluent wrong numbers. So the model is not asked what it knows about
a place. It is given functions that read our database, and its answer is checked afterwards.

## The path of a request

`POST /api/v1/assistant/ask` with `{ "question": "...", "locationId": 4 }`:

1. **Limits.** Each question costs money, so each device gets 10 in any 24 hours, checked with a signed device token
   and counted in Postgres (details in note 16, Part G).
2. **Validation** (`assistant.schemas.ts`). Zod rejects a short question or a long history before anything is paid for.
3. **Tool loop** (`assistant.service.ts`). We send the question and a list of tools. The model replies "call
   `get_local_warming` with `locationId: 4`". The SDK's _tool runner_ runs our function, sends the result back, and
   repeats until the model writes its answer. We stop after 4 model calls or 25 seconds.
4. **Tools** (`assistant.tools.ts`). Each one calls a service that already existed. No new SQL. This is the reward for
   keeping rules in services and not in routes: a second caller needs no copy of them.
5. **Source IDs** (`sources.ts`). Every result is stamped `D1`, `D2`, … The registry lives for one request only.
6. **Checks** (`citations.ts`). Cited IDs that were never issued are dropped. Every number in the answer must appear
   in a tool result, in an impact note or in the question; if one does not, the answer is marked as not verified.

## Ideas worth keeping

- **A tool's description is an instruction.** "Compared with 1991-2020, NOT 1951-1980" stops the model mixing two
  baselines.
- **Round where the app rounds.** The warming tool rounds exactly like the Home card, so chat and card agree.
- **Errors go back to the model.** A failed tool returns a message the model can react to. Only messages we wrote
  (`AppError`) pass through; anything else is logged and replaced.
- **The API is stateless.** The app sends the last 4 turns each time. The server stores no conversation, and
  `thread: false` tells the SDK not to store one on the API side either.
- **Optional dependency.** Without an API key the climate endpoints still work; only the `/assistant` routes answer 501.

## What the checks do not do

The number check proves a number was _somewhere_ in the data, not that it was used correctly. It does not check
words at all. That is why the 15-question eval exists.

## Try it

Put `ANTHROPIC_API_KEY` and `ASSISTANT_DEVICE_SECRET` in `apps/api/.env`, run `yarn workspace api dev`, then get a
device token and ask:

```
TOKEN=$(curl -s -X POST localhost:4000/api/v1/assistant/device | sed 's/.*"token":"\([^"]*\)".*/\1/')
curl -X POST localhost:4000/api/v1/assistant/ask -H 'content-type: application/json' \
  -H "X-Device-Token: $TOKEN" -d '{"question":"How much warmer is it here?","locationId":4}'
```
