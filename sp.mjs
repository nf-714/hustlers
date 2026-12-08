import { chromium } from 'playwright';
import fs from 'fs';
const names = fs.readdirSync('/tmp/hz').filter(f=>f.endsWith('.svg') && f!=='6Z598MR2R6VMC3EGN94J1KXXFG.svg');
const cells = names.map(n => `<figure style="margin:0;background:#fff;padding:6px;border-radius:4px"><img src="file:///tmp/hz/${n}" style="width:96px;height:96px;image-rendering:pixelated;display:block;margin:auto"><figcaption style="font:11px monospace;text-align:center;color:#000">${n.slice(0,6)}</figcaption></figure>`).join('');
fs.writeFileSync('/tmp/sp.html', `<html><body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(7,1fr);gap:8px;padding:10px">${cells}</body></html>`);
const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1100,height:520}});
await p.goto('file:///tmp/sp.html'); await p.waitForTimeout(500);
await p.screenshot({path:'/tmp/sp.png', fullPage:true}); await b.close();
