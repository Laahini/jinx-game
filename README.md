# Jinx

Say the same thing as anyone else and you are both out. Last one left wins.

## Run it

    npm install
    npm start

Then open http://localhost:3000. It needs Node 18 or newer.
Run `npm test` to check the rules and play a full match with 100 connected players.

## Put it online

Any host that runs a Node server works, such as Railway, Render or Fly. The start command is `npm start` and it reads `PORT`.
Run a single instance, because rooms live in memory. A restart ends any open games.

Vercel and Netlify functions will not work, since the server has to stay running.

## Settings

- `NIGHTLY_HOUR` is the hour of the big public game, 21 by default
- `NIGHTLY_ZONE` is its time zone, America/New_York by default
- `JOIN_LIMIT` is how many rooms or joins one address can make a minute, 150 by default

## Where things are

- `public/engine.js` has all the rules, including the timers at the top
- `public/words.js` has the categories and accepted answers
- `public/art.js` draws the pixel art cans
- `public/app.js` and `public/index.html` are the screens
- `names.js` blocks offensive names, with a list of real names it should let through
- `server.js` runs the rooms and the nightly game

## Credits

- Fonts are Jersey 15 and IBM Plex Mono (SIL Open Font License)
- Name filtering uses obscenity (MIT)

## Words and spelling

`public/words.js` holds the familiar answers that bots, short lists and showdowns use. `public/more.js` holds thousands of extra answers players can use. It is generated, so edit `tools/build-more.js` and run it against a copy of [dariusk/corpora](https://github.com/dariusk/corpora) (CC0): `node tools/build-more.js path/to/corpora/data`.

Small slips on familiar words are corrected. Anything less certain is offered as a button. Rare words are never filled in without asking, so gibberish can't win a round.
