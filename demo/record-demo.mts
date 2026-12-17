/**
 * Records the BusinessOS demo video (TCSS 490 Artifact 5).
 *
 *   node demo/record-demo.mts
 *
 * What it does, start to finish:
 *   1. Rebuilds the demo business with `scripts/seed-demo.mts` (made-up data),
 *      using a fresh random password that never leaves this process.
 *   2. Starts `next dev` on port 3200 (or reuses one already running there).
 *   3. Visits every page once off camera so dev-mode compiling isn't filmed.
 *   4. Films a scripted walkthrough with Playwright (1280x720) and notes when
 *      each scene starts.
 *   5. Writes demo/captions.srt from those times and burns the captions into
 *      demo/businessos-demo.mp4 with ffmpeg.
 *   6. Checks with ffprobe that the video runs 60 to 120 seconds.
 *
 * Needs: .env.local (Supabase), Playwright's Chromium, ffmpeg and ffprobe on PATH.
 */
import { chromium, type Page } from "@playwright/test";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const DEMO_DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DEMO_DIR, "..");
const TMP = path.join(DEMO_DIR, ".tmp");
const PORT = 3200;
const BASE = `http://localhost:${PORT}`;
const EMAIL = "demo-owner@example.test"; // same account the seed script creates
const PASSWORD = `Demo-${randomBytes(12).toString("base64url")}`;
const OUTPUT = path.join(DEMO_DIR, "businessos-demo.mp4");
const SIZE = { width: 1280, height: 720 };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const visible = (page: Page, label: string | RegExp) =>
  page.getByLabel(label).filter({ visible: true }).first();

/* ------------------------------------------------------------------ setup */

function seedDemoData() {
  console.log("Seeding demo data...");
  execFileSync(
    process.execPath,
    [
      "--env-file=.env.local",
      "--disable-warning=MODULE_TYPELESS_PACKAGE_JSON",
      "scripts/seed-demo.mts",
    ],
    { cwd: ROOT, env: { ...process.env, DEMO_PASSWORD: PASSWORD }, stdio: "ignore" },
  );
}

async function serverUp() {
  try {
    return (await fetch(`${BASE}/login`)).ok;
  } catch {
    return false;
  }
}

async function startServer(): Promise<ChildProcess | null> {
  if (await serverUp()) {
    console.log(`Reusing the server already on port ${PORT}.`);
    return null;
  }
  console.log("Starting next dev...");
  const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
  const child = spawn(process.execPath, [nextBin, "dev", "--port", String(PORT)], {
    cwd: ROOT,
    stdio: "ignore",
  });
  for (let i = 0; i < 120; i++) {
    if (await serverUp()) return child;
    await sleep(1000);
  }
  stopServer(child);
  throw new Error("next dev did not start within 2 minutes");
}

function stopServer(child: ChildProcess | null) {
  if (!child?.pid) return;
  if (process.platform === "win32") {
    try {
      execFileSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
    } catch {
      // already gone
    }
  } else {
    child.kill("SIGTERM");
  }
}

async function signIn(page: Page, slow: boolean) {
  await page.goto(`${BASE}/login`);
  const email = visible(page, "Email");
  const password = visible(page, "Password");
  if (slow) {
    await email.pressSequentially(EMAIL, { delay: 35 });
    await password.pressSequentially("demo-password", { delay: 0 }); // typed look only
    await password.fill(PASSWORD);
  } else {
    await email.fill(EMAIL);
    await password.fill(PASSWORD);
  }
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/dashboard$/, { timeout: 60_000 });
}

const ROUTES = [
  "/dashboard",
  "/customers",
  "/appointments",
  "/finances",
  "/intelligence/opportunities",
  "/intelligence/simulator",
  "/intelligence/experiments",
  "/intelligence/memory",
];

/** Visits every page once, off camera, so dev-mode compiling isn't filmed. */
async function warmUp() {
  console.log("Warming up pages...");
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: SIZE });
  await signIn(page, false);
  for (const route of ROUTES) {
    await page.goto(`${BASE}${route}`);
    await page.waitForLoadState("networkidle");
  }
  await browser.close();
}

/* ------------------------------------------------------------- recording */

type Cue = { start: number; end: number; text: string };

function card(title: string, subtitle: string, lines: string[]) {
  return `<!doctype html><html><body style="margin:0;height:100vh;display:flex;
    flex-direction:column;align-items:center;justify-content:center;gap:18px;
    background:#0f172a;color:#f8fafc;font-family:Segoe UI,Arial,sans-serif;text-align:center">
    <div style="font-size:64px;font-weight:700">${title}</div>
    <div style="font-size:28px;color:#93c5fd">${subtitle}</div>
    ${lines.map((l) => `<div style="font-size:22px;color:#cbd5e1">${l}</div>`).join("")}
  </body></html>`;
}

/** Smoothly scrolls the main page down and back up. */
async function tour(page: Page, ms: number) {
  const steps = 20;
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, 60);
    await sleep(ms / (steps * 2));
  }
  for (let i = 0; i < steps; i++) {
    await page.mouse.wheel(0, -60);
    await sleep(ms / (steps * 2));
  }
}

async function tryStep(label: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (e) {
    console.warn(`  (skipped "${label}": ${e instanceof Error ? e.message.split("\n")[0] : e})`);
  }
}

async function record(): Promise<{ video: string; cues: Cue[] }> {
  console.log("Recording...");
  rmSync(TMP, { recursive: true, force: true });
  mkdirSync(TMP, { recursive: true });

  const browser = await chromium.launch();
  const context = await browser.newContext({
    viewport: SIZE,
    recordVideo: { dir: TMP, size: SIZE },
  });
  const page = await context.newPage();
  const t0 = Date.now();
  const cues: Cue[] = [];

  /** Runs one scene with its caption, padded to at least `minMs`. */
  async function scene(text: string, minMs: number, fn: () => Promise<void>) {
    const start = Date.now();
    await fn();
    const left = minMs - (Date.now() - start);
    if (left > 0) await sleep(left);
    cues.push({ start: start - t0, end: Date.now() - t0, text });
    console.log(`  ${((Date.now() - t0) / 1000).toFixed(1)}s  ${text.slice(0, 60)}`);
  }

  await scene(
    "BusinessOS: business management and growth intelligence for small appointment-based service businesses.",
    6000,
    async () => {
      await page.setContent(
        card("BusinessOS", "Manage smarter. Grow faster.", [
          "For barbershops, salons, detailers and cleaners",
          "TCSS 490 Moonshot · UW Tacoma",
        ]),
      );
    },
  );

  await scene(
    "An owner signs in. Each business only ever sees its own data: checked on the server and again by database row-level security.",
    9000,
    () => signIn(page, true),
  );

  await scene(
    "Dashboard: revenue, expenses, estimated operating surplus and top services, all computed from real records (demo data here).",
    11000,
    async () => {
      await page.waitForLoadState("networkidle");
      await sleep(2500);
      await tour(page, 7000);
    },
  );

  await scene(
    "Customers: search, notes and each customer's full visit and payment history.",
    10000,
    async () => {
      await page.goto(`${BASE}/customers`);
      await page.waitForLoadState("networkidle");
      await sleep(2500);
      await tryStep("open a customer", async () => {
        await page.getByRole("link", { name: "Sam Ortiz" }).filter({ visible: true }).first().click();
        await page.waitForLoadState("networkidle");
      });
      await sleep(2000);
      await tour(page, 3000);
    },
  );

  await scene(
    "Appointments run in the business's own timezone, with scheduled, completed, cancelled and no-show status.",
    8000,
    async () => {
      await page.goto(`${BASE}/appointments`);
      await page.waitForLoadState("networkidle");
      await sleep(2000);
      await tour(page, 4000);
    },
  );

  await scene(
    "Finances: sales and expenses stored as whole cents, and the database allows only one sale per appointment.",
    8000,
    async () => {
      await page.goto(`${BASE}/finances`);
      await page.waitForLoadState("networkidle");
      await sleep(2000);
      await tour(page, 4000);
    },
  );

  await scene(
    "Opportunities: regulars who are overdue compared with their OWN visit rhythm, with the reason and an estimated (not guaranteed) value.",
    13000,
    async () => {
      await page.goto(`${BASE}/intelligence/opportunities`);
      await page.waitForLoadState("networkidle");
      await sleep(4000);
      await tour(page, 7000);
    },
  );

  await scene(
    "Decision Simulator: what a 10% price increase could do to revenue under pessimistic, expected and optimistic demand. Hypothetical, with a break-even point.",
    14000,
    async () => {
      await page.goto(`${BASE}/intelligence/simulator`);
      await page.waitForLoadState("networkidle");
      await sleep(1500);
      await tryStep("pick a service", async () => {
        await page.getByRole("link", { name: /^Haircut \(/ }).filter({ visible: true }).first().click();
        await page.waitForLoadState("networkidle");
      });
      await tryStep("fill the simulator", async () => {
        await visible(page, "Price change (%)").pressSequentially("10", { delay: 120 });
        await visible(page, "Appointments per month").pressSequentially("120", { delay: 120 });
        await visible(page, "Variable cost per appointment ($, optional)").pressSequentially("8", {
          delay: 120,
        });
        await page.getByRole("button", { name: "Run simulation" }).click();
        await page.getByRole("table", { name: "Simulation results" }).waitFor({ timeout: 15_000 });
      });
      await sleep(2000);
      await tour(page, 4000);
    },
  );

  await scene(
    "Experiments: plan a change, write down what you expect, then compare it with what actually happened.",
    8000,
    async () => {
      await page.goto(`${BASE}/intelligence/experiments`);
      await page.waitForLoadState("networkidle");
      await sleep(2500);
      await tour(page, 3500);
    },
  );

  await scene(
    "Business Memory: a log of decisions, why they were made, what was expected and what was observed.",
    8000,
    async () => {
      await page.goto(`${BASE}/intelligence/memory`);
      await page.waitForLoadState("networkidle");
      await sleep(2500);
      await tour(page, 3500);
    },
  );

  await scene(
    "Built with Claude Code from my spec, architecture and rules. Next: email win-back for detailers and lash artists, tested with real owners.",
    7000,
    async () => {
      await page.setContent(
        card("BusinessOS", "Built with Next.js, Supabase and Claude Code", [
          "Tested with Vitest and Playwright · money in integer cents · row-level security",
          "Next: email win-back for ceramic-coating detailers and lash artists",
        ]),
      );
    },
  );

  const video = await page.video()!.path();
  await context.close();
  await browser.close();
  return { video, cues };
}

/* --------------------------------------------------------- captions + mp4 */

function srtTime(ms: number) {
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  const pad = (n: number, w = 2) => String(n).padStart(w, "0");
  return `${pad(h)}:${pad(m)}:${pad(s)},${pad(ms % 1000, 3)}`;
}

function writeCaptions(cues: Cue[]) {
  const srt = cues
    .map((c, i) => `${i + 1}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`)
    .join("\n");
  writeFileSync(path.join(DEMO_DIR, "captions.srt"), srt);
}

function encode(webm: string) {
  console.log("Burning captions and encoding mp4...");
  const raw = path.join(TMP, "raw.webm");
  renameSync(webm, raw);
  const style =
    "FontName=Arial,FontSize=13,PrimaryColour=&H00FFFFFF,BackColour=&H99000000,BorderStyle=4,Outline=1,MarginV=18,MarginL=40,MarginR=40";
  // Run from demo/ so the subtitles filter gets a plain relative path (no Windows drive-letter escaping).
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-i",
      path.relative(DEMO_DIR, raw),
      "-vf",
      `subtitles=captions.srt:force_style='${style}'`,
      "-c:v",
      "libx264",
      "-preset",
      "medium",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-an",
      path.basename(OUTPUT),
    ],
    { cwd: DEMO_DIR, stdio: "ignore" },
  );
}

function checkDuration() {
  const out = execFileSync(
    "ffprobe",
    ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", OUTPUT],
    { encoding: "utf8" },
  );
  const seconds = Number.parseFloat(out.trim());
  console.log(`\nVideo: ${OUTPUT}\nDuration: ${seconds.toFixed(1)} s`);
  if (!(seconds >= 60 && seconds <= 120)) {
    throw new Error(`Duration ${seconds.toFixed(1)} s is outside the required 60-120 s`);
  }
}

/* ------------------------------------------------------------------- main */

async function main() {
  if (!existsSync(path.join(ROOT, ".env.local"))) throw new Error("Missing .env.local");
  seedDemoData();
  const server = await startServer();
  try {
    await warmUp();
    const { video, cues } = await record();
    writeCaptions(cues);
    encode(video);
    checkDuration();
  } finally {
    stopServer(server);
    rmSync(TMP, { recursive: true, force: true });
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
