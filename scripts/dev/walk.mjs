// Scrolls through the running preview and photographs it: node scripts/dev/walk.mjs <outDir> <width> <height> <n|reduce|off> <selector:fraction>...
// e.g. node scripts/dev/walk.mjs shots 1440 900 n '#about:0' '[data-storey]:2.5' '#skills:0.2'   (off = no WebGL)
import { chromium } from '@playwright/test'
const [out,W,H,mode,...steps]=process.argv.slice(2); const w=+W,h=+H,t=w<800||h<500
const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']}); const c=await b.newContext({viewport:{width:w,height:h},isMobile:t,hasTouch:t,deviceScaleFactor:t?2:1,reducedMotion:mode==='reduce'?'reduce':'no-preference'}); const p=await c.newPage(); p.on('pageerror',e=>console.log('ERR',e.message)); p.on('console',m=>m.type()==='error'&&console.log('con',m.text()))
if(mode==='off') await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext=function(type,...rest){return /webgl/.test(type)?null:get.call(this,type,...rest)}})
await p.goto('http://localhost:4173'); if(mode!=='off') await p.waitForFunction(()=>document.documentElement.dataset.stage==='live'); await p.waitForTimeout(mode==='off'?800:4800)
let k=0; for(const s of steps){const [sel,fr]=s.split(':'); await p.evaluate(async([sel,fr])=>{const e=document.querySelector(sel).getBoundingClientRect(); const to=scrollY+e.top+e.height*fr-innerHeight*(sel.includes('storey')||sel.includes('module')?.5:0); const from=scrollY; for(let i=1;i<=25;i++){scrollTo({top:from+(to-from)*i/25,behavior:'instant'}); await new Promise(requestAnimationFrame)}},[sel,+fr]); await p.waitForTimeout(1900); await p.screenshot({path:`${out}/w${w}${mode}-${String(k++).padStart(2,'0')}.png`})}
await b.close()
