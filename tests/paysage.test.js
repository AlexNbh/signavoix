// Téléphone à l'horizontale : l'image caméra reste dégagée et tous les boutons restent visibles.
// Part de l'image caméra non recouverte par l'interface (grille de 40×20 points), portrait et paysage.
const { chromium } = require('playwright');
const BASE = process.env.BASE || 'http://localhost:8765/';
const R = [];
(async () => { const b = await chromium.launch({ args: ['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'] });
for (const [w,h] of [[390,844],[844,390],[932,430]]) {
const c = await b.newContext({ viewport:{width:w,height:h}, serviceWorkers:'block', permissions:['camera'], hasTouch:true, isMobile:true });
await c.addInitScript(() => { localStorage.setItem('sv_awakeTip','1'); });
const p = await c.newPage(); await p.goto(BASE+'index.html'); await p.waitForFunction(()=>window.__sv,null,{timeout:60000});
await p.click('#start'); await p.waitForFunction(()=>document.getElementById('welcome').hidden,null,{timeout:120000});
await p.evaluate(()=>{document.getElementById('said').textContent='Bonjour, je voudrais un renseignement';document.getElementById('hear').hidden=false;document.getElementById('heard').textContent='Oui bien sûr, que puis-je faire pour vous ?';});
await p.waitForTimeout(800);
const r = await p.evaluate(()=>{ const v=document.getElementById('cam').getBoundingClientRect(); let free=0,n=0;
  for(let i=0;i<40;i++)for(let j=0;j<20;j++){const x=v.left+(i+.5)*v.width/40,y=v.top+(j+.5)*v.height/20;const e=document.elementFromPoint(x,y);n++;if(e&&(e.id==='overlay'||e.id==='cam'||e.id==='stage'))free++;}
  const heard=document.getElementById('heard').getBoundingClientRect(), said=document.getElementById('said').getBoundingClientRect();
  const dk=document.getElementById('dock').getBoundingClientRect(), hr=document.getElementById('hear').getBoundingClientRect(), ot=document.getElementById('out').getBoundingClientRect();
  return {dockVisible: dk.bottom<=innerHeight+1, chevauchement: Math.max(0, Math.round(hr.bottom-ot.top)), libre:Math.round(100*free/n), camLargeur:Math.round(v.width), lisible: heard.height>0 && said.height>0 && said.bottom<=innerHeight && heard.bottom<=innerHeight}; });
console.log(`${w}×${h}`, JSON.stringify(r));
R.push([w,h,r]);
await c.close(); }
const ok = R.every(([w,h,r]) => r.dockVisible && !r.chevauchement && r.lisible && (w < h ? r.libre >= 45 : r.libre >= 75));
console.log(ok ? 'paysage : OK' : 'paysage : ÉCHEC'); await b.close(); })();
