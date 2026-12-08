import { chromium } from 'playwright';
import fs from 'fs';
const names = fs.readFileSync('/tmp/hz/cards.txt','utf8').trim().split('\n');
const cells = names.map(n => `<figure><img src="file:///tmp/hz/${n}"><figcaption>${n.slice(0,6)}</figcaption></figure>`).join('');
const html = `<html><body style="margin:0;background:#222;font:11px monospace;color:#fff;display:grid;grid-template-columns:repeat(6,1fr);gap:6px;padding:6px">${cells.replace(/<figure>/g,'<figure style="margin:0">').replace(/<img /g,'<img style="width:100%;display:block" ').replace(/<figcaption>/g,'<figcaption style="padding:2px">')}</body></html>`;
fs.writeFileSync('/tmp/sheet.html', html);
const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1500,height:1200}});
await p.goto('file:///tmp/sheet.html'); await p.waitForTimeout(500);
await p.screenshot({path:'/tmp/sheet.png', fullPage:true}); await b.close();
