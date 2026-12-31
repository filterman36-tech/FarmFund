# Telegram notifications

## Setup

1. Message @BotFather, send `/newbot`, copy the token.
2. Add the bot to the target group.
3. Post any message in the group, then open
   `https://api.telegram.org/bot<TOKEN>/getUpdates` and copy
   `result[0].message.chat.id` (negative, e.g. `-1001234567890`).
4. Put both values in `.env.local` and restart the dev server.

## Behaviour

- Fires once per **submitted** application. Drafts and edits do not notify.
- Best-effort: a Telegram failure never blocks or rolls back a submit. The
  applicant sees an info toast; the record still saves.
- One retry on `429`, honouring `retry_after`, capped at 5s.
- HTML parse mode, every interpolated value escaped, hard-capped at 3900 chars.

## Privacy

`VITE_` variables are inlined into the built bundle, so the bot token is public.
Acceptable for a post-only bot scoped to one group; revoke via BotFather if
abused. For a secret token, set `VITE_TELEGRAM_PROXY_URL` to your own endpoint
and leave the token unset.

Applications carry grower PII: email, phone, county, farm name. Only invite
people who should see that.

## Out of scope

- Fee payment and funds release do not notify.
- Delivery is not recorded in Firestore, so there is no retry queue.
