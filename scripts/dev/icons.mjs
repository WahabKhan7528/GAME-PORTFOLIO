// Makes the other icon files from public/favicon.svg after it changes: node scripts/dev/icons.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'

const svg = readFileSync('public/favicon.svg', 'utf8')
const browser = await chromium.launch({ channel: 'chrome' })
const png = async (size) => {
  const page = await browser.newPage({ viewport: { width: size, height: size } })
  await page.setContent(`<style>*{margin:0}svg{display:block;width:100vw;height:100vh}</style>${svg}`)
  const data = await page.screenshot()
  await page.close()
  return data
}
writeFileSync('public/apple-touch-icon.png', await png(180))
// An .ico is a short table followed by the pictures, which may be PNG files
const sizes = [16, 32, 48]
const pictures = await Promise.all(sizes.map(png))
await browser.close()
const head = Buffer.alloc(6 + 16 * sizes.length)
head.writeUInt16LE(1, 2)
head.writeUInt16LE(sizes.length, 4)
let at = head.length
sizes.forEach((size, i) => {
  const entry = 6 + 16 * i
  head.writeUInt8(size, entry)
  head.writeUInt8(size, entry + 1)
  head.writeUInt16LE(1, entry + 4)
  head.writeUInt16LE(32, entry + 6)
  head.writeUInt32LE(pictures[i].length, entry + 8)
  head.writeUInt32LE(at, entry + 12)
  at += pictures[i].length
})
writeFileSync('public/favicon.ico', Buffer.concat([head, ...pictures]))
