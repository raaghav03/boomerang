# Boomerang

**Say any habit. Boomerang remembers what you tell it, and brings you back when you drift.**

A voice habit coach for people with ADHD, and anyone who loses track of time. Built solo for the Sarvam Year-End Hackathon.

![Sketch of the main screen and the nudge](sketch.png)

## How it works

1. **Say a habit.** "I want to read before bed." Boomerang works out how to measure it, how often, and a tiny version for hard days.
2. **Log by talking.** "Did 40 minutes, legs. Squats were too heavy."
3. **Drift.** You open social media or a game.
4. **Get nudged with your own words.** "Squats felt heavy last time, so go lighter today. Ready?"
5. **Talk back.** "I'm tired." It offers ten minutes at home, and that still counts.

## What works today

The voice log. Tap the button and talk, and Boomerang saves what you did, notes what to bring up next time, and answers out loud. You can type instead. Logs are kept in your browser.

Still to come: the drift nudge and talking back, streaks, and the finished design. See [PRD.md](PRD.md) for the full plan.

## Run it

You need Node.js 22 or later and a [Sarvam API key](https://docs.sarvam.ai).

```bash
git clone https://github.com/raaghav03/boomerang.git
cd boomerang
npm install
cp .env.example .env.local   # then add your key to SARVAM_API_KEY
npm run dev
```

Open http://localhost:3000 and allow the microphone.

## How Sarvam is used

| Step | Sarvam product |
|---|---|
| Hears you | Saaras, `saaras:v4` |
| Turns one messy sentence into separate logs and a note for next time | Sarvam 105B, `sarvam-105b-conversations` |
| Replies out loud | Bulbul, `bulbul:v4-flash` |

The code is in [lib/sarvam.ts](lib/sarvam.ts). Times and durations are worked out in plain code, not by the model.

## Stack

Next.js, Tailwind and shadcn are in place. Postgres, Vercel, Sarvam Prism and Sarvam Translate come next.
