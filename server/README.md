# The multiplayer server

A Cloudflare Worker with one Durable Object for each campus. It passes on who is where, what players say (filtered) and what
happens on the sports grounds. It fits Cloudflare's free plan.

## Put it online (about 5 minutes)

1. Make a free Cloudflare account: https://dash.cloudflare.com/sign-up (no payment card needed).
2. Install Node.js (https://nodejs.org). In this folder:

   ```sh
   npx wrangler login      # opens the browser, you approve
   npx wrangler deploy
   ```

3. Wrangler prints an address such as `https://delft-simulator.<you>.workers.dev`. Put it in `index.html`, with `wss`:

   ```js
   window.CAMPUS_CONFIG = { multiplayer: 'wss://delft-simulator.<you>.workers.dev' };
   ```

4. Publish the page again. Next to the clock you now see "1 online".

`ORIGINS` in `wrangler.toml` lists the websites that may connect. Add yours when the page moves.

## Run it on your own computer

```sh
npx wrangler dev --port 8787                # the real server, here
node ../tools/rules_test.mjs                # its rules: silencing, the daily limit, names. Needs no running server
node ../tools/server_test.mjs               # checks the running server
node ../tools/bots.mjs 60 120               # sixty robots for two minutes
# open http://localhost:5391/?play&mp=ws://127.0.0.1:8787 in two windows
```

## What it can take

- 200 players on a campus; when it is full the next ones go to a second campus, up to five. Players on different campuses do
  not see each other.
- The free plan counts messages that come in: about 2 million a day. A player who walks among others sends 1 to 4 a second, one
  who plays a game about 8 (and the first on the football field some 4 more), one who stands still or is alone almost none. When a day goes too fast the server asks everybody to send less often;
  movement then stays smooth but is shown up to about two seconds later. When the day is used up, the game goes on
  without other players until midnight UTC.

## What it does with people's data

- Nothing players say is stored. Names, looks and positions are only in memory while somebody is connected.
- Kept for at most a day: how many messages came in, where the trams were held up, and who is silenced until when (by the
  random number their browser sends).
- Names and messages go through `words.js`. Its lists are written with every letter shifted by 13, so that nobody has to read
  them by accident. `node ../tools/words.mjs "a sentence"` shows what it does with a sentence, and `--add word xyz` adds one.
- Players can hide each other. When three different people have hidden somebody, that person cannot chat for ten minutes.
