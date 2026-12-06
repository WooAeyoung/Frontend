import { expect, test } from '@playwright/test'

test.describe('production regression', () => {
  test.use({ viewport: { width: 1440, height: 900 }, reducedMotion: 'no-preference' })
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('wooaeyoung.feature-tour.v1', 'seen')
      localStorage.setItem('wooaeyoung.feature-tour.v2', 'seen')
    })
  })

  test('home restores its pinned ScrollTrigger story after reload', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('.story-stage')).toBeVisible()
    await expect.poll(() => page.locator('.pin-spacer').count()).toBeGreaterThan(0)

    await page.mouse.wheel(0, 2300)
    await expect.poll(() => page.locator('.story-root').getAttribute('data-step')).toBe('02')
    await expect(page.locator('.story-stage')).toHaveCSS('position', 'fixed')

    await page.reload()
    await expect.poll(() => page.locator('.pin-spacer').count()).toBeGreaterThan(0)
  })

  test('pet can move, pause, hide, and reappear', async ({ page }) => {
    await page.goto('/')
    const pet = page.locator('.roaming-pet')
    await expect(pet).toBeVisible()
    const initialLeft = await pet.evaluate(element => getComputedStyle(element).left)
    await page.waitForTimeout(900)
    await expect.poll(() => pet.evaluate(element => getComputedStyle(element).left)).not.toBe(initialLeft)

    await page.getByRole('button', { name: '펫 설정' }).click()
    await page.getByRole('button', { name: '걷기 멈추기' }).click()
    await page.getByRole('button', { name: '펫 설정' }).click()
    await expect(page.getByRole('button', { name: '걷기 재개' })).toBeVisible()
    await page.getByRole('button', { name: '펫 숨기기' }).click()
    await expect(page.getByRole('button', { name: '🐾 펫 보이기' })).toBeVisible()
    await page.getByRole('button', { name: '🐾 펫 보이기' }).click()
    await expect(pet).toBeVisible()
  })

  test('supplement analysis uses the live NIAS v3 API result', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('button', { name: '영양제 분석' }).click()
    await page.getByRole('textbox', { name: '이름' }).fill('회귀테스트')
    await page.getByRole('spinbutton', { name: '체중(kg)' }).fill('10')
    await page.getByRole('spinbutton', { name: '나이' }).fill('36')
    await page.getByRole('button', { name: '추가' }).first().click()

    const [response] = await Promise.all([
      page.waitForResponse(candidate => candidate.url().includes('/api/v1/analyses') && candidate.request().method() === 'POST'),
      page.getByRole('button', { name: '맞춤 분석 시작하기' }).click(),
    ])
    expect(response.status()).toBe(200)
    const body = await response.json()
    expect(body.standardVersion).toBe('NIAS-v3')
    await expect(page.getByText('결과 18 종 성분')).toBeVisible()
  })

  test('mobile home keeps the story and pet controls visible', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'no-preference' })
    await page.goto('/')
    await expect(page.locator('.story-stage')).toBeVisible()
    await expect(page.getByRole('button', { name: '펫 설정' })).toBeVisible()
    await page.screenshot({ path: 'test-results/mobile-home.png' })
    await page.close()
  })
})

test.describe('first visit feature tour', () => {
  test('uses a compact mascot bubble, moves with the real target, and follows page navigation', async ({ page }) => {
    await page.addInitScript(() => localStorage.removeItem('wooaeyoung.feature-tour.v2'))
    await page.goto('/')
    const tour = page.getByRole('region', { name: '기능 둘러보기' })
    await expect(tour).toBeVisible({ timeout: 5_000 })
    const bubble = tour.locator('.feature-tour-card')
    await expect(bubble.locator('.feature-tour-narrator')).toHaveCount(0)
    const target = page.locator('.story-stage')
    const [targetBox, bubbleBox] = await Promise.all([target.boundingBox(), bubble.boundingBox()])
    expect(targetBox && bubbleBox).toBeTruthy()
    expect(bubbleBox!.width).toBeLessThan(350)
    await expect(tour.locator('.feature-tour-spotlight')).toBeVisible()
    await page.getByRole('button', { name: 'About Us', exact: true }).click()
    await expect(tour.getByRole('heading', { name: '분석 기준과 서비스 원칙' })).toBeVisible()
    await expect(page.locator('.about-page')).toBeInViewport()
    await expect(tour.locator('.feature-tour-spotlight')).toBeVisible()
    await page.getByRole('button', { name: '안내 설정' }).click()
    await expect(tour.locator('.feature-tour-narrator')).toBeVisible()
    await page.getByRole('button', { name: '기능 안내 닫기' }).click()
    await expect(tour).toBeHidden()
    await page.getByRole('button', { name: '영양제 분석', exact: true }).click()
    await expect(tour.getByRole('heading', { name: '반려동물 정보를 먼저 등록해요' })).toBeVisible()
    await expect(page.locator('.profile-panel')).toBeInViewport()
    await expect(page.locator('.profile-panel input').first()).toBeEnabled()
    await page.getByRole('button', { name: '기능 안내 닫기' }).click()
    await page.getByRole('button', { name: '반려동물 기록', exact: true }).click()
    await expect(tour.getByRole('heading', { name: '분석과 일상 기록을 이어서 관리' })).toBeVisible()
    await expect(page.locator('.records-page')).toBeVisible()
    await expect(tour.locator('.feature-tour-spotlight')).toBeVisible()
    await page.getByRole('button', { name: '기능 안내 닫기' }).click()
    await page.getByRole('button', { name: '고객센터', exact: true }).click()
    await expect(tour.getByRole('heading', { name: '모르는 내용을 바로 검색' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: '고객센터 검색' })).toBeEnabled()
    await expect(page.getByRole('textbox', { name: '고객센터 검색' })).toHaveValue('')
    await page.getByRole('button', { name: '기능 안내 닫기' }).click()
    await page.locator('.language-selector select').selectOption('en')
    await page.getByRole('button', { name: /Feature tour/ }).click()
    await expect(page.getByRole('region', { name: 'Feature tour' }).getByRole('heading', { name: 'See the whole care journey at a glance' })).toBeVisible()
    await page.getByRole('button', { name: /Next/ }).click()
    await expect(page.getByRole('region', { name: 'Feature tour' }).getByRole('heading', { name: 'Choose the language you prefer' })).toBeVisible()
    await page.getByRole('button', { name: /Close feature tour/ }).click()
    await page.locator('.language-selector select').selectOption('ja')
    await page.getByRole('button', { name: /機能案内/ }).click()
    await expect(page.getByRole('region', { name: '機能案内' }).getByRole('heading', { name: 'ウエヨンのケアの流れをひと目で' })).toBeVisible()
    await page.screenshot({ path: 'test-results/feature-tour-desktop.png' })
    await page.getByRole('button', { name: /機能案内を閉じる/ }).click()
  })

  test('fits on a phone screen', async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
    await page.addInitScript(() => localStorage.removeItem('wooaeyoung.feature-tour.v2'))
    await page.goto('/')
    await expect(page.getByRole('region', { name: '기능 둘러보기' })).toBeVisible({ timeout: 5_000 })
    await expect(page.getByRole('button', { name: '기능 안내', exact: true })).toBeVisible()
    await page.screenshot({ path: 'test-results/feature-tour-mobile.png' })
    await page.close()
  })
})
