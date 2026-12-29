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

- Fonts are Passion One, Figtree and Jersey 15 (SIL Open Font License)
- The music and sound effects are original and made in `public/sound.js`
- Name filtering uses obscenity (MIT)
- Word lists include WordNet 3.1 (Princeton University, see public/wordnet-license.txt) and dariusk/corpora (CC0)

## Words and spelling

`public/words.js` holds the familiar answers that bots, short lists and showdowns use. `public/more.js` holds about 10,000 extra answers players can use. It is generated from WordNet and [dariusk/corpora](https://github.com/dariusk/corpora), with a typed list in `tools/build-more.js` filling in brands, nicknames and newer things. To rebuild it, get both sources and run `node tools/build-more.js path/to/corpora/data path/to/wordnet-db/dict`.

Answers the lists turn down are printed to the server log every 10 minutes and on restart, on lines starting with `REJECTED`. Only the category, the word and a count are kept.

Small slips on familiar words are corrected. Anything less certain is offered as a button. Rare words are never filled in without asking, so gibberish can't win a round.
