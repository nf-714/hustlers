import { chromium } from 'playwright';
import fs from 'fs';
const names = ['6JZ7A0Q9NXN27VM0CWEF78BC1Q','00GFZ5JQ6FKBJTHJX68429ERMD','3JSWY7KVMBD3TGN1TM253E783D','76FQ44Z0MS4JNWX9AGPY502B6K','452VFXHWBJSCA9TVJQ61MJNGRC','2TWMG569PHFGZT5BA8BC7DJ157'];
const cells = names.map(n => `<figure style="margin:0"><img src="file:///Users/nasif/projects/hustle/public/cards/tmp-${n}.png" style="width:100%;display:block"><figcaption style="padding:3px;color:#fff">${n.slice(0,6)}</figcaption></figure>`).join('');
fs.writeFileSync('/tmp/sq2.html', `<html><body style="margin:0;background:#222;font:12px monospace;display:grid;grid-template-columns:repeat(6,1fr);gap:8px;padding:8px">${cells}</body></html>`);
const b = await chromium.launch(); const p = await b.newPage({viewport:{width:1600,height:800}});
await p.goto('file:///tmp/sq2.html'); await p.waitForTimeout(600);
await p.screenshot({path:'/tmp/sq2.png', fullPage:true}); await b.close();
