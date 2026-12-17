# Demo video

`businessos-demo.mp4` is a captioned walkthrough of BusinessOS, about 105 seconds long (TCSS 490 Artifact 5 demo video). It was made entirely by [`record-demo.mts`](record-demo.mts), a script Claude Code wrote and ran.

```bash
node demo/record-demo.mts
```

The script:

1. Rebuilds the clearly labeled demo business with `scripts/seed-demo.mts` (made-up data), using a random password that stays inside the script.
2. Starts `next dev` on port 3200, or reuses a server already running there.
3. Visits every page once off camera, so dev-mode compiling isn't filmed.
4. Films a scripted Playwright walkthrough at 1280x720: sign-in, dashboard, customers, appointments, finances, Opportunities, Decision Simulator, Experiments, Business Memory.
5. Writes [`captions.srt`](captions.srt) from the actual start time of each scene, then burns the captions into the video with ffmpeg (H.264 mp4, no audio).
6. Checks with ffprobe that the video is 60 to 120 seconds long, and fails if it isn't.

**Needs:** `.env.local` with the Supabase variables, Playwright's Chromium (`npx playwright install chromium`), and `ffmpeg`/`ffprobe` on PATH.

The demo data is regenerated relative to today, so the dates and numbers on screen change with each run.
