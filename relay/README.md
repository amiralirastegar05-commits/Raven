# Raven relay (Cloudflare Worker + Durable Object)

یک رله‌ی اختصاصی برای بازی آنلاین. هر «کد اتاق» یک Durable Object است و هر پیام
بازی به بقیه‌ی سوکت‌های همان اتاق فرستاده می‌شود. پلن رایگان کلادفلر برای این
کار کافی است و کارت اعتباری نمی‌خواهد.

A tiny fan-out relay: one Durable Object per room code, every websocket message
is forwarded to the other sockets of that room. The free Workers plan is enough
(100k requests/day) and no credit card is required.

## Deploy (one time, ~2 minutes)

```bash
cd relay
npx wrangler login        # opens the browser, log in with your Cloudflare account
npx wrangler deploy       # prints the https://raven-relay.<you>.workers.dev url
```

Copy the printed URL into `DEFAULT_RELAY` at the top of `net.ts` once, rebuild
and everyone uses it automatically — players never see or configure anything.
For a quick experiment without a rebuild you can also append it to the link:

```
https://amiralirastegar05-commits.github.io/Raven/?room=ABCDE&relay=https://raven-relay.you.workers.dev
```

`DEFAULT_RELAY` is empty today, which means the game runs on the public broker
mesh (every reachable broker joined at once, packets de-duplicated by sender +
sequence). If the relay is unreachable the game falls back to that mesh, so
online play keeps working either way.

## Endpoints

| path | what |
| --- | --- |
| `/`, `/health` | `{"ok":true,...}` – used by the in-game "test connection" button |
| `/room/<CODE>` | websocket upgrade; `<CODE>` = 3–12 letters/digits, case-insensitive |

Behaviour: up to 8 sockets per room (a 9th gets `{"t":"full"}` and is closed),
every text frame is forwarded verbatim to the other sockets, and a socket that
drops sends `{"t":"bye","id":"<player id>"}` to the room so the game removes that
player instantly instead of waiting for the 6.5 s heartbeat timeout.

## Local test

```bash
cd relay
npx wrangler dev          # http://127.0.0.1:8787
curl http://127.0.0.1:8787/health
```

## Files

- `src/index.ts` – worker router + `Room` Durable Object
- `wrangler.toml` – bindings (`ROOMS`) and the `v1` migration (`new_sqlite_classes`)
- `tsconfig.json` – worker type-check (`npx tsc --noEmit`)
