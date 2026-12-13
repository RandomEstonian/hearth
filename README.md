# Hearth — Cozy Family Calendar & Dog Tracker 🏡🐾

A warm, playful, non-tech-friendly family hub designed for **Windows Desktop** and **Android phones** (installable PWA).

## What’s Included in Phase 1 (Local-First)
- **Visual Wall Calendar First** — Bright Month & Week calendar with color-coded family filters, day-detail popup, and one-click `.ics` import/export (Google Calendar & holiday compatible).
- **One-Tap Dog Activity Tracker** — Big tactile buttons for Meals, Walks, Potty, Meds, plus custom buttons showing *who* did it and *how long ago*, with quick notes, Undo, today's timeline, and recurring health care reminders (flea/tick, heartworm, grooming, vet) synced onto the calendar.
- **Daily & Repeating Tasks** — Auto-resetting daily & weekly chores with a cheerful family streak counter and one-off to-dos.
- **Big Plans & Projects** — Long-term trips, home upgrades, and seasonal goals with live countdowns and step-by-step prep checklists linked directly to the wall calendar.
- **Gentle Reminders** — Upcoming event & task notifications only (no spam), with per-person toggles and Quiet Hours.
- **Flexible Household Roster** — Starts ready for You, Wife, and Dog, and lets you rename everyone, change colors/emojis, or add kids & extra pets anytime.

## Running Locally on Windows
Double-click `Launch-Hearth.bat`, or run:
```bash
npm install
npm run dev
```
Then open `http://localhost:5175` in Edge or Chrome (click the install icon in the address bar to install Hearth as a standalone Windows desktop app!).

## Phase 2 (Cloud Sync & Background Android Push)
The data layer in `src/services/storage.ts` uses a clean `StorageAdapter` interface and `public/sw.js` already includes a Web Push listener so Supabase + Vercel deployment can be wired in seamlessly whenever you're ready!
