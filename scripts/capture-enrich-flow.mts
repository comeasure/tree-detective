import puppeteer from 'puppeteer-core'
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'

const BASE = 'http://127.0.0.1:5173'
const MEDIA = '/cursor/stores/bc-01a23616-c622-7c9b-9e39-c958cf0a6478/media'
const ARTIFACTS = '/opt/cursor/artifacts'
const UPLOAD = '/tmp/qa-unknown-leaf.jpg'

mkdirSync(MEDIA, { recursive: true })
mkdirSync(ARTIFACTS, { recursive: true })

function saveBoth(pagePath: string, name: string) {
  const dest = join(MEDIA, name)
  copyFileSync(pagePath, dest)
  copyFileSync(pagePath, join(ARTIFACTS, name))
  console.log('saved', dest)
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome-stable',
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--window-size=390,900'],
    defaultViewport: { width: 390, height: 844, deviceScaleFactor: 2 },
  })
  const page = await browser.newPage()
  await page.goto(`${BASE}/detective`, { waitUntil: 'networkidle2', timeout: 60000 })
  await page.evaluate(() => localStorage.clear())
  await page.reload({ waitUntil: 'networkidle2' })

  const input = await page.$('input[type=file]')
  if (!input) throw new Error('no file input')
  await input.uploadFile(UPLOAD)

  // Wait for Stage A
  await page.waitForFunction(
    () => document.body.innerText.includes('阶段 A') || document.body.innerText.includes('从图中可见'),
    { timeout: 60000 },
  )

  // Answer 4 Stage A questions
  for (let i = 0; i < 4; i++) {
    await page.waitForSelector('.option:not([disabled])', { timeout: 15000 })
    await page.click('.option:not([disabled])')
    await page.waitForSelector('.btn-moss.btn-block', { timeout: 10000 })
    await page.click('.btn-moss.btn-block')
    await new Promise((r) => setTimeout(r, 300))
  }

  // Identify
  await page.waitForFunction(() => document.body.innerText.includes('你所观察的树是'), {
    timeout: 15000,
  })
  const options = await page.$$('.option:not([disabled])')
  let picked = false
  for (const opt of options) {
    const text = await page.evaluate((el) => el.textContent || '', opt)
    if (text.includes('白冷杉')) {
      await opt.click()
      picked = true
      break
    }
  }
  if (!picked && options[0]) await options[0].click()

  // Wait for wiki enrich
  await page.waitForFunction(
    () => {
      const t = document.body.innerText
      return t.includes('white fir') || t.includes('松科') || t.includes('百科暂不可用')
    },
    { timeout: 30000 },
  )
  await new Promise((r) => setTimeout(r, 500))
  // scroll facts into view
  await page.evaluate(() => {
    document.querySelector('.species-facts')?.scrollIntoView({ block: 'center' })
  })
  const revealShot = join(ARTIFACTS, '_tmp-wiki-enrich-reveal.png')
  await page.screenshot({ path: revealShot, fullPage: false })
  saveBoth(revealShot, 'wiki-enrich-reveal.png')

  const bodyText = await page.evaluate(() => document.body.innerText)
  console.log(
    'reveal_ok',
    bodyText.includes('white fir'),
    bodyText.includes('松科'),
    bodyText.includes('冷杉属'),
  )

  // Enter Stage B
  await page.evaluate(() => {
    const btns = [...document.querySelectorAll('button.btn-moss')]
    const enter = btns.find((b) => (b.textContent || '').includes('进入阶段 B'))
    ;(enter as HTMLButtonElement | undefined)?.click()
  })
  await page.waitForFunction(() => document.body.innerText.includes('阶段 B'), { timeout: 15000 })

  // Soft questions until done (choice or text)
  for (let i = 0; i < 8; i++) {
    const done = await page.evaluate(() => document.body.innerText.includes('本案告一段落'))
    if (done) break

    const hasChoice = await page.$('.option:not([disabled])')
    if (hasChoice) {
      await hasChoice.click()
      await page.waitForSelector('.explain-panel .btn-moss.btn-block, .btn-moss.btn-block', {
        timeout: 10000,
      })
      await page.evaluate(() => {
        const btn = document.querySelector('.explain-panel .btn-moss.btn-block') as HTMLButtonElement | null
        btn?.click()
      })
    } else {
      // text question — skip / continue
      await page.evaluate(() => {
        const btns = [...document.querySelectorAll('button.btn-moss')]
        const skip = btns.find((b) => /跳过|记下|完成探案|下一题/.test(b.textContent || ''))
        ;(skip as HTMLButtonElement | undefined)?.click()
      })
      await new Promise((r) => setTimeout(r, 200))
      await page.evaluate(() => {
        const btn = document.querySelector('.explain-panel .btn-moss.btn-block') as HTMLButtonElement | null
        btn?.click()
      })
    }
    await new Promise((r) => setTimeout(r, 500))
  }

  await page.waitForFunction(() => document.body.innerText.includes('本案告一段落'), {
    timeout: 30000,
  })
  await new Promise((r) => setTimeout(r, 400))
  const doneShot = join(ARTIFACTS, '_tmp-case-planted-done.png')
  await page.screenshot({ path: doneShot, fullPage: false })
  saveBoth(doneShot, 'case-planted-done.png')

  // Woodland with archive seed
  await page.goto(`${BASE}/woodland`, { waitUntil: 'networkidle2' })
  await page.evaluate(() => {
    const raw = localStorage.getItem('tree-detective-progress-v2')
    if (!raw) return
    const p = JSON.parse(raw)
    const sample = (p.planted || [])[0]
    if (sample) {
      p.archivedGroves = [
        {
          monthKey: '2026-11',
          label: '2026年11月林地',
          planted: [
            {
              ...sample,
              treeId: sample.treeId + '-nov',
              plantedAt: Date.now() - 86400000 * 20,
              caseStamp: '2026-11-12 10:00',
            },
          ],
          archivedAt: Date.now() - 86400000 * 5,
        },
      ]
      localStorage.setItem('tree-detective-progress-v2', JSON.stringify(p))
    }
  })
  await page.reload({ waitUntil: 'networkidle2' })
  await page.waitForFunction(() => document.body.innerText.includes('我的林地'), { timeout: 10000 })
  await new Promise((r) => setTimeout(r, 400))
  const woodShot = join(ARTIFACTS, '_tmp-woodland-monthly.png')
  await page.screenshot({ path: woodShot, fullPage: false })
  saveBoth(woodShot, 'woodland-monthly.png')

  await browser.close()
  console.log('done')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
