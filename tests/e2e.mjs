// End-to-end smoke test for the HUSTLE UI.
// Run the dev server first (npm run dev), then: URL=http://localhost:5173/ node tests/e2e.mjs
import { chromium } from "playwright";

const URL = process.env.URL ?? "http://localhost:5173/";
const errors = [];
const fail = (msg) => {
  console.error("FAIL:", msg);
  process.exitCode = 1;
};

const browser = await chromium.launch();

async function open(query = "") {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  page.on("pageerror", (e) => errors.push("PAGEERROR: " + e.message));
  await page.goto(URL + query, { waitUntil: "networkidle" });
  return page;
}

// 1. A human turn: roll, see the pawn land, resolve the space, finish the turn.
{
  const page = await open("?speed=3");
  await page.click(".start-btn");
  await page.click(".howto-head .chip-btn"); // skip the How to play popup
  await page.click(".roll-btn");
  await page.waitForSelector(".roll-btn.rolling");
  await page.waitForSelector(".roll-btn.rolling", { state: "detached", timeout: 10000 });
  for (let i = 0; i < 6; i++) {
    if (await page.$(".action-wrap.bot-driven")) break;
    const pass = await page.$(".boss .btn-ghost:not(:disabled)");
    if (pass) {
      await pass.click();
      continue;
    }
    const next = await page.$('[data-hotkey="enter"]:not(:disabled)');
    if (next) await next.click().catch(() => {});
    await page.waitForTimeout(300);
  }
  if (!(await page.$(".action-wrap.bot-driven"))) fail("turn did not pass to a bot");
  await page.close();
}

// 2. A whole game played by bots reaches the final score.
{
  const page = await open("?speed=8");
  await page.click(".seat-toggle"); // make the human a bot too
  await page.click(".start-btn");
  await page.click(".howto-head .chip-btn"); // skip the How to play popup
  await page.waitForSelector(".final", { timeout: 180000 }).catch(() => fail("bot game never finished"));
  const title = await page.textContent(".final-title").catch(() => "");
  if (!/wins|tie/.test(title ?? "")) fail(`unexpected final title: ${title}`);
  await page.close();
}

await browser.close();
if (errors.length) fail(errors.join("\n"));
console.log(process.exitCode ? "E2E FAILED" : "E2E OK");
