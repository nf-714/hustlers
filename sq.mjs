import { chromium } from 'playwright';
import fs from 'fs';
const names = (process.env.NAMES||'').split(',');
const cells = names.map(n => `<figure style="margin:0"><img src="file:///tmp/hz/${n}.png" style="width:100%;display:block;background:#888"><figcaption style="padding:3px;color:#fff">${n}</figcaption></figure>`).join('');
fs.writeFileSync('/tmp/sq.html', `<html><body style="margin:0;background:#222;font:12px monospace;display:grid;grid-template-columns:repeat(${names.length},1fr);gap:8px;padding:8px">${cells}</body></html>`);
const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1600,height:600}});
await p.goto('file:///tmp/sq.html'); await p.waitForTimeout(600);
await p.screenshot({path:'/tmp/sq.png', fullPage:true}); await b.close();
