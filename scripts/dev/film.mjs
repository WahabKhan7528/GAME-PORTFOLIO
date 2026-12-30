// Films loading and entrance: node scripts/dev/film.mjs <outDir> <width> <height> <megabits per second, 0 = unlimited>
import { chromium } from '@playwright/test'
import fs from 'node:fs'
const [out,w,h,mbps]=[process.argv[2],...process.argv.slice(3).map(Number)]; const touch=w<800
const b=await chromium.launch({channel:'chrome',args:['--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']}); const x=await b.newContext({viewport:{width:w,height:h},isMobile:touch,hasTouch:touch}); const p=await x.newPage(); const c=await x.newCDPSession(p)
await c.send('Network.enable'); if(mbps) await c.send('Network.emulateNetworkConditions',{offline:false,latency:60,downloadThroughput:mbps*125000,uploadThroughput:1e6})
const fr=[]; c.on('Page.screencastFrame',async f=>{fr.push([f.metadata.timestamp,f.data]); await c.send('Page.screencastFrameAck',{sessionId:f.sessionId}).catch(()=>{})})
await c.send('Page.startScreencast',{format:'jpeg',quality:75,maxWidth:w>1000?760:w,maxHeight:800}); const t0=Date.now()/1000
await p.goto('http://localhost:4173'); await p.waitForFunction(()=>document.documentElement.dataset.stage==='live',null,{timeout:40000}); const live=Date.now()/1000-t0; await p.waitForTimeout(4600); await c.send('Page.stopScreencast')
const want=[.25,.45,.62,.8,.97].map(k=>k*live).concat([.35,.8,1.3,1.8,2.4,3,4].map(d=>live+d)); want.forEach((t,k)=>{const f=fr.reduce((a,q)=>Math.abs(q[0]-t0-t)<Math.abs(a[0]-t0-t)?q:a); fs.writeFileSync(`${out}/g${String(k).padStart(2,'0')}.jpg`,Buffer.from(f[1],'base64'))}); console.log('live at',live.toFixed(1),'s frames',fr.length); await b.close()
