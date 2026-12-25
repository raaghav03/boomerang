# Boomerang: technical PRD

## Problem

You set habits, then lose track of time and forget them. Habit apps wait for you to remember. Screen-time limits say "stop", but not what to go back to.

## Promise

Habit apps remember that you did it. Boomerang remembers what you said, and brings it back when you're about to drift.

**For:** people with ADHD, and anyone who loses track of time. It makes no medical claims.

## Core flow

Say a habit → log by talking → it remembers → you drift → it nudges with your own words → you talk back → it adapts.

## What we build

**1. Any habit, by voice.** From one sentence it works out the measure (time, count or done), the schedule, and a tiny version for hard days. It asks at most one question, then shows the habit to confirm.

**2. Log by voice.** "Studied 4 to 6pm, DSA, two questions. Were tough, want to revise." This saves the time, the detail, the difficulty, and something to bring back later. You can undo or correct it. One sentence can hold several logs.

**3. Memory.** Useful details from past logs are saved with a date to return. When it nudges, it picks the one that helps most right now.

**4. The nudge.** It arrives when you open an app you chose, such as social media or a game, while a habit is still open. You can track many habits, but it nudges about one at a time.

**5. Talking back.** "I'm tired" gets a smaller version. "Gym's closed" gets a home version. "I'm on a break" is always a fine answer.

**6. Streaks and comebacks.** One streak per habit, plus totals that never go down.

**7. Weekly targets** that rise after good weeks and ease off after hard ones.

**Later:** 12-week path, more languages (English first).

**Not building:** native app, calendar sync, social features, detailed analytics.

## Tone

Friendly, a little cheeky, and always encouraging. Celebrate what was done and never scold. After a missed day: "You've done this 14 times. Today can be 15."

## Screens

1. **Today:** next action, habits, streaks, and a large talk button
2. **Nudge:** the conversation, with "Let's go" and "On a break"
3. **Setup:** habits, drifting apps, notifications

## Rules in plain code, not AI

- A day ends at 3am local time.
- A scheduled day counts if you meet the target or the tiny version. Rest days don't break a streak.
- A missed scheduled day restarts the current streak. Best streak and totals stay.
- Nudge only when a habit is open, there is time for it, you're not on a break, and it isn't quiet hours. One per drift, three a day at most.

AI handles language. Code handles dates, streaks and limits, so the numbers can be trusted.

## Architecture

One Next.js app with its API inside it.

```
Talk:  voice → Saaras → Prism (what kind of message?) → Sarvam 105B (structured log)
       → rules and Postgres → Bulbul (spoken reply)

Drift: iPhone Shortcut → /api/drift → wait → rules → Prism (which memory helps most?)
       → Sarvam 105B (the nudge) → web push → talk back
```

| Part | Choice |
|---|---|
| App | Next.js, Tailwind, shadcn |
| Hosting | Vercel |
| Data and memory | Postgres |
| Delayed nudges | Vercel Workflow |
| Notifications | Web push (iOS 16.4 or later, added to the Home Screen) |
| Identity | Anonymous device ID and secret token |

### Sarvam

| Product | Job |
|---|---|
| Saaras `saaras:v4` | Speech to text |
| Sarvam 105B `sarvam-105b` | Habits, logs, nudges and adapted plans |
| Prism `sarvam-prism` | Message type, best memory, and how to respond when you talk back |
| Bulbul `bulbul:v4-flash` | Spoken replies |
| Sarvam Translate | Other languages, later |

### Data

- `device`: id, token hash, timezone, quiet hours, push subscription
- `habit`: name, measure, target, tiny version, schedule
- `log`: habit, start, end, amount, note, difficulty, original text
- `memory`: log, what to bring back, date to return, used
- `drift`: app, time, nudge, response

Audio is not stored. You can delete everything. We only learn about apps you add, never what you do inside them. API keys stay on the server, and public use is rate limited.

## To prove early

1. Whether an iPhone Shortcut can report an app closing, as well as opening. If not, the nudge comes when the app opens.
2. The delay between finishing a sentence and hearing the reply.
3. Whether Sarvam 105B returns structured output on the v2 API.

## Design order

The nudge conversation, then voice logging, then Today. Words first, then the look.
