# Cheyme Guild server

The friends-only Guild boards (design: [docs/12-guilds-and-friends.md](../docs/12-guilds-and-friends.md)). One Cloudflare Worker and one D1 database, on Cloudflare's free plan. If the free limits are ever exceeded, requests fail until 00:00 UTC; nothing is ever billed.

## Run it on your Mac (for testing)

```bash
cd server
npm install
npm run db:local        # create the local database
npm run dev             # http://127.0.0.1:8787
```

The phone reaches it over USB:

```bash
adb reverse tcp:8787 tcp:8787
```

Tests:

```bash
npm test                # scoring rules (pure functions)
npm run e2e             # 16 end-to-end checks against the running dev server
node test/friends.mjs CODE clear   # three fake friends join your Guild and clear today
```

## Put it on Cloudflare (free)

You do steps 1–2 once; they need your own Cloudflare account (email sign-up, no card).

1. Create a free account at dash.cloudflare.com.
2. Log in from this folder (opens your browser):
   ```bash
   npx wrangler login
   ```
3. Create the database and copy the `database_id` it prints into `wrangler.toml`:
   ```bash
   npx wrangler d1 create cheyme-guild
   ```
4. Create the tables, then deploy:
   ```bash
   npm run db:remote
   npm run deploy
   ```
   Wrangler prints the address, like `https://cheyme-guild.<your-subdomain>.workers.dev`.
5. On the phone: Settings → Guild server → paste that address. (Or change `DEFAULT_URL` in `GuildSync.kt` so every build uses it.)

## What's stored

Only what doc 12 §5 lists: your name, your Hunter Card, which recent days were cleared (with the time) or off, Gate focus minutes, Guilds, salutes and duels. Never quest names, apps, Mana, missed days or the Lantern. `DELETE /v1/me` erases a player completely.

## Known limits

- `/v1/register` is open by design (a new phone has nothing to sign with yet). It still needs a valid signature from the key it registers. If it's ever abused, add a free Cloudflare rate-limiting rule on that path in the dashboard.
- Polling, not push: friends see a change within about 3 minutes while a Guild is active. Fine for the free plan up to roughly 1,000 daily players (doc 12 §11.4).
