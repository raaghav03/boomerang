# Boomerang

**Say any habit. Boomerang remembers what you tell it, and brings you back when you drift.**

A voice habit coach for people with ADHD, and anyone who loses track of time. Built solo for the Sarvam Year-End Hackathon.

![Boomerang: start, today, a habit, talking, a nudge and a comeback](screens.png)

## How it works

1. **Say a habit.** "I want to read before bed." Boomerang works out how to measure it, how often, and a tiny version for hard days.
2. **Log by talking.** "Did 40 minutes, legs. Squats were too heavy."
3. **Drift.** You open social media or a game.
4. **Get nudged with your own words.** "Squats felt heavy last time, so go lighter today. Ready?"
5. **Talk back.** "I'm tired." It offers ten minutes at home, and that still counts.

## What works today

- **Talk:** say a new habit, something you did, or both at once. Boomerang saves it and notes what to bring up next time. You can type instead, and change or undo anything.
- **Streaks:** see your week, a calendar and your best run for each habit. A tiny version on a hard day still counts.
- **Nudge:** tap "I'm drifting", then talk back. If you're tired, it offers something smaller.
- **Hindi:** pick हिन्दी and the whole app changes: the screens, what it hears, what it says and the notifications.
- **Comebacks:** every return adds one, and the total never goes down.

- **It calls you back by itself:** your iPhone tells Boomerang when you open a distracting app. If you're still there after a few minutes, you get a notification. At most three a day, and only if something is left to do.

There is no sign-up. Each device gets its own secret key, and habits are kept on the device with a copy on the server so nudges know what's next. "Delete everything" in Settings removes both.

See [PRD.md](PRD.md) for the full plan.

## Run it

You need Node.js 22 or later, a [Sarvam API key](https://docs.sarvam.ai) and a free [Neon](https://neon.com) Postgres database.

```bash
git clone https://github.com/raaghav03/boomerang.git
cd boomerang
npm install
cp .env.example .env.local   # then fill in SARVAM_API_KEY and DATABASE_URL
npm run db:migrate           # creates the tables
npm run dev
```

Open http://localhost:3000, allow the microphone, and tap "See an example first" to look around.

To get nudges on an iPhone, the app has to be online: deploy it to Vercel, add it to your Home Screen, then follow the three steps in Settings.

## How Sarvam is used

| Step | Sarvam product |
|---|---|
| Hears you | Saaras, `saaras:v4` |
| Turns one messy sentence into separate logs and a note for next time | Sarvam 105B, `sarvam-105b-conversations` |
| Holds the nudge conversation | Sarvam 105B, `sarvam-105b-conversations` |
| Writes the first draft of the app in other languages | Sarvam Translate, `sarvam-translate:v1` |
| Polishes that draft so it sounds like a friend | Sarvam 105B, `sarvam-105b-conversations` |
| Replies out loud, when you tap the speaker or talk back to a nudge | Bulbul, `bulbul:v4-flash` |

The code is in [lib/sarvam.ts](lib/sarvam.ts). To add a language, run `npm run translate ta`, check the text in `lang/ta.json`, then add it to [lang/index.ts](lang/index.ts) and to `READY` in [lib/languages.ts](lib/languages.ts). Each language is translated once and saved, so using the app costs nothing extra. Times and durations are worked out in plain code, not by the model.

## Stack

Next.js, Tailwind, shadcn and Three.js for the app. Neon Postgres with Drizzle for data. Vercel for hosting, and Vercel Workflow for the wait before a nudge. Sarvam Prism and more languages come next.
