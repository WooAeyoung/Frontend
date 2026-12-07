import { mkdirSync } from 'node:fs'
import { expect, test } from '@playwright/test'

const stages = [
  'home-story', 'language-menu', 'main-navigation', 'about-content', 'pet-profile',
  'product-entry', 'analysis-run', 'analysis-result', 'analysis-result', 'records-page',
  'records-workspace', 'support-search', 'support-guides', 'support-companion',
  'nearby-vets', 'jarvis-toggle', 'roaming-pet',
]
const viewports = [
  { width: 1920, height: 1080, name: '1920x1080' },
  { width: 1366, height: 768, name: '1366x768' },
  { width: 390, height: 844, name: '390x844' },
]

for (const viewport of viewports) {
  test(`all 17 feature-tour targets stay in view at ${viewport.name}`, async ({ browser }) => {
    test.setTimeout(120_000)
    mkdirSync('artifacts/feature-tour', { recursive: true })
    const context = await browser.newContext({ viewport, reducedMotion: 'reduce' })
    const page = await context.newPage()
    await page.addInitScript(() => {
      localStorage.removeItem('wooaeyoung.feature-tour.v1')
      localStorage.removeItem('wooaeyoung.feature-tour.v2')
    })
    await page.goto('/')
    const tour = page.locator('.feature-tour')
    await expect(tour).toHaveAttribute('data-tour-step', '1', { timeout: 8_000 })

    for (let index = 0; index < stages.length; index += 1) {
      const expectedStep = index + 1
      if (expectedStep === 2) {
        const selector = page.locator('.language-selector select')
        const initial = await selector.inputValue()
        await expect(selector).not.toHaveValue(initial)
        await selector.focus()
        await selector.press('Tab')
        await expect(page.locator('.feature-tour-next')).toBeVisible()
      }
      await expect(tour).toHaveAttribute('data-tour-step', String(expectedStep))
      await expect(tour).toHaveAttribute('data-tour-target', stages[index])
      const target = page.locator(`[data-tour-id="${stages[index]}"]`)
      await expect(target).toHaveCount(1)
      await expect(page.locator('.feature-tour-guide')).toBeVisible({ timeout: 5_000 })
      await expect(page.locator('.feature-tour-spotlight')).toBeVisible()

      const [targetBox, guideBox] = await Promise.all([target.boundingBox(), page.locator('.feature-tour-guide').boundingBox()])
      expect(targetBox, `stage ${expectedStep} target has no layout box`).toBeTruthy()
      expect(guideBox, `stage ${expectedStep} guide has no layout box`).toBeTruthy()
      expect(guideBox!.x).toBeGreaterThanOrEqual(15)
      expect(guideBox!.y).toBeGreaterThanOrEqual(15)
      expect(guideBox!.x + guideBox!.width).toBeLessThanOrEqual(viewport.width - 15)
      expect(guideBox!.y + guideBox!.height).toBeLessThanOrEqual(viewport.height - 15)
      await expect(page.locator('.feature-tour-character')).toHaveCount(1)
      await expect(page.locator('.roaming-pet, .web-pet-show')).toHaveCount(0)
      await expect(page.locator('.pet-companion:visible')).toHaveCount(stages[index] === 'support-companion' ? 1 : 0)

      await page.screenshot({ path: `artifacts/feature-tour/${viewport.name}-step-${String(expectedStep).padStart(2, '0')}.png` })
      if (index < stages.length - 1) {
        await page.locator('.feature-tour-next').click()
        await expect(tour).toHaveAttribute('data-tour-step', String(expectedStep + 1))
      }
    }
    await context.close()
  })
}

test('English analysis instructions stay translated and point at the run button', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('wooaeyoung.feature-tour.v2', 'seen')
  })
  await page.goto('/')
  await page.locator('.language-selector select').selectOption('en')
  await page.getByRole('button', { name: 'Feature tour' }).click()
  const tour = page.locator('.feature-tour')
  await expect(tour).toHaveAttribute('data-tour-step', '1')
  await page.locator('.feature-tour-next').click()
  await page.locator('.language-selector select').selectOption('en')
  for (let step = 2; step <= 6; step += 1) {
    await page.locator('.feature-tour-next').click()
    await expect(tour).toHaveAttribute('data-tour-step', String(step + 1))
  }
  await expect(tour).toHaveAttribute('data-tour-target', 'analysis-run')
  await expect(tour.getByRole('heading', { name: 'Start the analysis when you are ready' })).toBeVisible()
  await expect(tour.locator('.feature-tour-card')).not.toContainText(/[가-힣]/)
  await expect(page.locator('[data-tour-id="analysis-run"]')).toBeInViewport()
  await page.screenshot({ path: 'artifacts/feature-tour/english-analysis-run.png' })
})
