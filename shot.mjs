import { chromium } from 'playwright';
const [,, url, out, w, h, wait, actions] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const errors = [];
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', e => errors.push('PAGEERROR: ' + e.message));
await page.goto(url, { waitUntil: 'networkidle' });
await page.waitForTimeout(+wait || 1200);
if (actions) { for (const a of actions.split(';')) { if (!a) continue; if (a.startsWith('click:')) await page.click(a.slice(6)); else if (a.startsWith('wait:')) await page.waitForTimeout(+a.slice(5)); } }
await page.screenshot({ path: out, fullPage: false });
console.log(errors.length ? errors.join('\n') : 'NO_ERRORS');
await browser.close();
