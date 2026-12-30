// Hottest functions: node scripts/dev/profile.mjs <width> <height> <pixel ratio> <cpu slowdown> <scroll|load>
import { chromium } from '@playwright/test'
const [w,h,r,slow,what]=[...process.argv.slice(2,6).map(Number),process.argv[6]]
const b=await chromium.launch({channel:'chrome',headless:false}); const x=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:r,isMobile:w<800,hasTouch:w<800}); const p=await x.newPage(); const c=await x.newCDPSession(p)
await c.send('Emulation.setCPUThrottlingRate',{rate:slow}); await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval',{interval:500})
const top=(pr)=>{const self={},dt=pr.timeDeltas; const id=Object.fromEntries(pr.nodes.map(n=>[n.id,n])); let tot=0; pr.samples.forEach((s,i)=>{const n=id[s].callFrame; const k=`${n.functionName||'(anon)'} ${n.url.split('/').pop()}:${n.lineNumber}:${n.columnNumber}`; self[k]=(self[k]||0)+dt[i]/1000; tot+=dt[i]/1000}); return [Math.round(tot),...Object.entries(self).sort((a,b)=>b[1]-a[1]).slice(0,16).map(([k,v])=>`${Math.round(v)}ms ${k}`)]}
if(what==='load'){await c.send('Profiler.start'); await p.goto('http://localhost:4173'); await p.waitForFunction(()=>document.documentElement.dataset.stage==='live'); console.log(top((await c.send('Profiler.stop')).profile).join('\n'))}
else{await p.goto('http://localhost:4173'); await p.waitForFunction(()=>document.documentElement.dataset.stage==='live'); await p.waitForTimeout(5500); await c.send('Profiler.start')
await p.evaluate(()=>new Promise(d=>{const s=performance.now();const f=t=>{const k=Math.min(1,(t-s)/3000);scrollTo(0,k*innerHeight);k<1?requestAnimationFrame(f):d()};requestAnimationFrame(f)})); console.log(top((await c.send('Profiler.stop')).profile).join('\n'))}
await b.close()
