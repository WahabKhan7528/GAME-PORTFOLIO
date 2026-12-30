// Browser work per frame while scrolling from the hero to About, with and without the menu: node scripts/dev/trace.mjs
import { chromium } from '@playwright/test'
const b=await chromium.launch({channel:'chrome',headless:false,args:['--window-size=1536,960']}); const x=await b.newContext({viewport:{width:1536,height:864},deviceScaleFactor:1.25}); const p=await x.newPage()
await p.goto('http://localhost:4173'); await p.waitForFunction(()=>document.documentElement.dataset.stage==='live'); await p.waitForTimeout(5000)
for(const css of ['','header{display:none!important}']){await p.addStyleTag({content:css||'x{}'}); await b.startTracing(p,{categories:['devtools.timeline','cc','viz','gpu']})
const n=await p.evaluate(()=>new Promise(d=>{let n=0;const s=performance.now();const f=t=>{n++;const k=Math.min(1,(t-s)/2500);scrollTo(0,k*innerHeight);k<1?requestAnimationFrame(f):d(n)};requestAnimationFrame(f)}))
const ev=JSON.parse((await b.stopTracing()).toString()).traceEvents; const names={}; for(const e of ev) if(e.ph==='M'&&e.name==='thread_name') names[e.pid+':'+e.tid]=e.args.name
const sum={}; for(const e of ev) if(e.ph==='X'&&e.dur){const k=(names[e.pid+':'+e.tid]||'?')+' | '+e.name; (sum[k]??=[0,0]); sum[k][0]+=e.dur/1000; sum[k][1]++}
console.log('---',css||'with menu','frames',n); console.log(Object.entries(sum).filter(([k])=>/Main \| (Layout|UpdateLayoutTree|PrePaint|Paint|Layerize|Commit|RasterTask|FunctionCall|FireAnimationFrame|EventDispatch|ProxyMain::BeginMainFrame)|Raster|SwapBuffers|DrawFrame|WebGL|SkiaRenderer|Gpu.*Scheduler::RunTask/.test(k)).sort((a,b)=>b[1][0]-a[1][0]).slice(0,16).map(([k,[t,c]])=>`${(t/n).toFixed(2)}ms/f x${c} ${k}`).join('\n')); await p.evaluate(()=>scrollTo(0,0)); await p.waitForTimeout(1000)}
await b.close()
