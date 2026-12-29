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
- `public/app.js` and `public/index.html` are the screens
- `names.js` blocks offensive names, with a list of real names it should let through
- `server.js` runs the rooms and the nightly game

## Credits

- 3D pictures in `public/img` are Microsoft Fluent Emoji (MIT)
- `public/lib` has Motion (MIT) and canvas-confetti (ISC)
- Fonts are Titan One and Fredoka (SIL Open Font License)
- Name filtering uses obscenity (MIT)
