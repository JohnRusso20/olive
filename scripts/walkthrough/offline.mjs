// Clicks through Olive's main flows with no AI keys (on-device agent, pantry search,
// camera describe fallback, barcode with a mocked lookup) and saves screenshots.
// Usage: npm run dev, then `node scripts/walkthrough/offline.mjs [baseUrl]`.
// Requires Playwright with Chromium (npx playwright install chromium).
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:3000';
const OUT = new URL('./shots/offline/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const step = async (page, name, wait = 900) => { await page.waitForTimeout(wait); await page.screenshot({ path: OUT + name + '.png' }); console.log('✓', name); };
(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], deviceScaleFactor: 1, permissions: ['camera'] });
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('olive-v1')) localStorage.setItem('olive-v1', JSON.stringify({ state: { profile: { name: 'Maya', onboarded: true, createdAt: Date.now() }, goals: { calories: 1800, protein: 125, carbs: 180, fat: 60, fiber: 25 } }, version: 1 }));
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().split('\n')[0]); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  await page.route('**/api/barcode/**', r => r.fulfill({ json: { product: { key: 'off:0049000028911', name: 'Sparkling Peach Water', brand: 'Bubly', serving: { label: '1 can (355 ml)', grams: 355 }, nutrients: { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, sugar: 0, sodium: 0 }, source: 'off', barcode: '0049000028911' } } }));
  await page.goto(BASE + '/?demo=1', { waitUntil: 'networkidle' });
  await step(page, '10-day-empty', 1500);

  // pull in yesterday's breakfast
  await page.getByTestId('usual-breakfast').click();
  await step(page, '11-usual-flying', 350);
  await step(page, '12-usual-done', 1400);

  // add sheet: search + quick add
  await page.getByTestId('dock-add').click();
  await step(page, '13-add-sheet', 900);
  await page.getByTestId('search-input').fill('oat latte');
  await step(page, '14-search', 900);
  await page.getByTestId('quick-add').first().click();
  await step(page, '15-quick-added', 600);
  await page.getByTestId('search-input').fill('salmon');
  await page.waitForTimeout(600);
  await page.getByTestId('food-row').first().click();
  await step(page, '16-food-sheet', 900);
  await page.getByTestId('scrubber').evaluate(e => e.closest('.scroll-y').scrollBy(0, 220)); await page.waitForTimeout(300);
  const sc = await page.getByTestId('scrubber').boundingBox();
  await page.mouse.move(sc.x + 20, sc.y + 30); await page.mouse.down();
  await page.mouse.move(sc.x - 20, sc.y + 30, { steps: 8 }); await page.mouse.up();
  await step(page, '17-food-scrubbed', 900);
  console.log('qty', await page.getByTestId('qty').textContent());
  await page.getByText('Dinner', { exact: true }).last().click();
  await page.getByTestId('food-cta').click();
  await step(page, '18-after-add', 1500);

  // agent
  await page.getByTestId('dock-agent').click();
  await step(page, '19-agent-empty', 900);
  await page.getByTestId('agent-input').fill('2 eggs and a slice of sourdough toast for lunch');
  await page.getByTestId('agent-send').click();
  await step(page, '20-agent-reply', 2200);
  await page.getByTestId('agent-input').fill('how am I doing?');
  await page.getByTestId('agent-send').click();
  await step(page, '21-agent-summary', 1800);
  await page.getByRole('button', { name: 'Close' }).last().click();
  await page.waitForTimeout(700);
  await page.getByTestId('day-scroll').evaluate(el => el.scrollTo(0, 420));
  await step(page, '22-day-scrolled', 700);
  await page.getByTestId('day-scroll').evaluate(el => el.scrollTo(0, 0));

  // swipe to previous day
  const pg = await page.getByTestId('day-pager').boundingBox();
  await page.mouse.move(60, pg.y + 200); await page.mouse.down();
  await page.mouse.move(200, pg.y + 205, { steps: 6 });
  await step(page, '23-swipe-mid', 50);
  await page.mouse.move(330, pg.y + 205, { steps: 4 }); await page.mouse.up();
  await step(page, '24-swipe-mid2', 120);
  await step(page, '25-yesterday', 1200);

  // calendar
  await page.getByTestId('day-title').click();
  await step(page, '26-calendar', 1200);
  await page.getByRole('button', { name: 'Previous month' }).click();
  await step(page, '27-calendar-prev', 900);
  await page.getByRole('button', { name: 'Next month' }).click();
  await page.waitForTimeout(500);
  await page.locator('[data-testid^="cal-"]').nth(10).click();
  await step(page, '28-picked-day', 1200);

  // nutrition + settings
  await page.getByRole('button', { name: 'Today' }).first().click().catch(() => {});
  await page.waitForTimeout(600);
  await page.getByTestId('macro-row').click();
  await step(page, '29-nutrition', 1000);
  await page.mouse.click(200, 30);
  await page.waitForTimeout(700);
  await page.getByRole('button', { name: 'Settings' }).click();
  await step(page, '30-settings', 1000);
  await page.locator('.scroll-y').last().evaluate(el => el.scrollTo(0, 700));
  await step(page, '31-settings-2', 600);
  await page.mouse.click(200, 20);
  await page.waitForTimeout(700);

  // camera photo → describe flow
  await page.getByTestId('dock-camera').click();
  await step(page, '32-camera', 1800);
  await page.getByTestId('shutter').click();
  await step(page, '33-captured', 1200);
  await page.getByTestId('describe-input').fill('salmon, rice and asparagus');
  await page.getByRole('button', { name: 'Match' }).click();
  await step(page, '34-photo-results', 1200);
  await page.getByTestId('photo-add').click();
  await step(page, '35-after-photo', 1600);

  // barcode (lookup mocked)
  await page.getByTestId('dock-camera').click();
  await page.waitForTimeout(800);
  await page.getByText('Barcode', { exact: true }).click();
  await step(page, '36-barcode', 1200);
  await page.getByTestId('barcode-input').fill('0049000028911');
  await page.getByRole('button', { name: 'Find', exact: true }).click();
  await step(page, '37-barcode-food', 2000);

  console.log('ERRORS:\n' + errors.slice(0, 15).join('\n'));
  await browser.close();
})().catch(e => { console.error('FAILED', e.message.split('\n').slice(0, 4).join('\n')); process.exit(1); });
