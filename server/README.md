# Multiplayer relay

A Cloudflare Worker with one Durable Object that relays positions, looks and waves between players. Cloudflare's
free plan covers it for a campus-sized audience. Up to 64 players share one room.

## Deploy (about 5 minutes)

1. Create a free Cloudflare account (https://dash.cloudflare.com/sign-up).
2. Install Node.js (https://nodejs.org), then in this folder:

   ```sh
   npx wrangler login
   npx wrangler deploy
   ```

3. Wrangler prints a URL like `https://delft-simulator-relay.<your-subdomain>.workers.dev`. In `index.html` set:

   ```js
   window.CAMPUS_CONFIG = { multiplayer: 'wss://delft-simulator-relay.<your-subdomain>.workers.dev' };
   ```

4. Redeploy the site. The clock chip shows "N online" when connected.

## Test locally without Cloudflare

```sh
python tools/relay.py 8787
# open http://127.0.0.1:5391/?play&mp=ws://127.0.0.1:8787 in two tabs
```

## What it accepts

Names are trimmed to 18 letters, digits and simple punctuation; looks are small integers; positions are clamped;
messages over 1 KB or faster than ~30 per second are dropped. Nothing is stored.
