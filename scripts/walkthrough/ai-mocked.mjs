// Same walkthrough with /api/status, /api/agent, /api/vision and /api/image mocked,
// to exercise the agent tool loop, photo results and the image "develop" shader.
// Usage: npm run dev, then `node scripts/walkthrough/ai-mocked.mjs [baseUrl]`.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium, devices } = require('playwright');
const sharp = require('sharp');
const BASE = process.argv[2] || 'http://localhost:3000';
const OUT = new URL('./shots/ai-mocked/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });
const step = async (page, name, wait = 900) => { await page.waitForTimeout(wait); await page.screenshot({ path: OUT + name + '.png' }); console.log('✓', name); };

async function studioShot(hue) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768">
    <defs><radialGradient id="bg" cx="40%" cy="30%"><stop offset="0" stop-color="#fbf3ee"/><stop offset="1" stop-color="#ead8cf"/></radialGradient>
    <radialGradient id="f" cx="40%" cy="35%"><stop offset="0" stop-color="hsl(${hue},55%,72%)"/><stop offset="1" stop-color="hsl(${hue},45%,48%)"/></radialGradient></defs>
    <rect width="768" height="768" fill="url(#bg)"/>
    <ellipse cx="400" cy="560" rx="270" ry="60" fill="#c9a99a" opacity=".35"/>
    <circle cx="384" cy="400" r="250" fill="#fffdfb"/><circle cx="384" cy="400" r="190" fill="#f6efea"/>
    <circle cx="350" cy="380" r="120" fill="url(#f)"/><circle cx="450" cy="440" r="80" fill="url(#f)" opacity=".85"/>
  </svg>`;
  return (await sharp(Buffer.from(svg)).jpeg({ quality: 80 }).toBuffer()).toString('base64');
}

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const ctx = await browser.newContext({ ...devices['iPhone 15 Pro'], deviceScaleFactor: 1, permissions: ['camera'] });
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('olive-v1')) localStorage.setItem('olive-v1', JSON.stringify({ state: { profile: { name: 'Maya', onboarded: true, createdAt: Date.now() } }, version: 1 }));
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().split('\n')[0]); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.route('**/api/status', r => r.fulfill({ json: { agent: true, vision: true, images: true, imageProvider: 'gemini', requiresCode: false } }));
  let imageCalls = 0;
  await page.route('**/api/image', async r => {
    imageCalls++;
    const { name } = r.request().postDataJSON();
    await new Promise(res => setTimeout(res, 2600));
    let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) % 360;
    r.fulfill({ json: { data: await studioShot(h), mime: 'image/jpeg' } });
  });
  const agentBodies = [];
  await page.route('**/api/agent', async r => {
    const body = r.request().postDataJSON();
    agentBodies.push(body);
    const last = body.messages[body.messages.length - 1];
    const isToolResult = Array.isArray(last.content) && last.content[0].type === 'tool_result';
    let lines;
    if (!isToolResult) {
      lines = [
        { type: 'text', delta: 'Ooh, matcha and a muffin, ' }, { type: 'text', delta: 'what a cozy start. ' },
        { type: 'final', stop_reason: 'tool_use', content: [
          { type: 'text', text: 'Ooh, matcha and a muffin, what a cozy start. ' },
          { type: 'tool_use', id: 'tu_1', name: 'log_foods', input: { meal: 'breakfast', items: [
            { name: 'Iced matcha latte', serving_label: '16 oz, oat milk', grams: 470, calories: 190, protein: 4, carbs: 30, fat: 6, fiber: 1, sugar: 24 },
            { name: 'Blueberry muffin', serving_label: '1 bakery muffin', grams: 113, calories: 420, protein: 6, carbs: 58, fat: 18, fiber: 2, sugar: 32 },
          ] } },
        ] },
      ];
    } else {
      const res = JSON.parse(last.content[0].content);
      console.log('  tool result →', JSON.stringify(res).slice(0, 160));
      lines = [
        { type: 'text', delta: "Both are on breakfast. " }, { type: 'text', delta: "Lunch with some protein would balance the day nicely 🌿" },
        { type: 'final', stop_reason: 'end_turn', content: [{ type: 'text', text: "Both are on breakfast. Lunch with some protein would balance the day nicely 🌿" }] },
      ];
    }
    await new Promise(res => setTimeout(res, 500));
    r.fulfill({ contentType: 'application/x-ndjson', body: lines.map(l => JSON.stringify(l)).join('\n') + '\n' });
  });
  await page.route('**/api/vision', async r => {
    await new Promise(res => setTimeout(res, 1800));
    r.fulfill({ json: { title: 'Poke bowl', items: [
      { name: 'Salmon poke', serving_label: '4 oz', grams: 113, category: 'protein', confidence: 0.9, calories: 210, protein: 23, carbs: 2, fat: 12, fiber: 0 },
      { name: 'Sushi rice', serving_label: '1 cup', grams: 160, category: 'grain', confidence: 0.85, calories: 240, protein: 4, carbs: 53, fat: 0.5, fiber: 1 },
      { name: 'Avocado', serving_label: '1/3 fruit', grams: 50, category: 'fruit', confidence: 0.8, calories: 80, protein: 1, carbs: 4, fat: 7, fiber: 3 },
      { name: 'Edamame', serving_label: '1/4 cup', grams: 40, category: 'veg', confidence: 0.7, calories: 50, protein: 5, carbs: 4, fat: 2, fiber: 2 },
    ] } });
  });

  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await step(page, '01-today', 1200);

  // Agent with a real tool loop
  await page.getByTestId('dock-agent').click();
  await page.waitForTimeout(700);
  await page.getByTestId('agent-input').fill('I had an iced matcha latte and a blueberry muffin this morning');
  await page.keyboard.press('Enter');
  await step(page, '02-agent-thinking', 300);
  await step(page, '03-agent-done', 2200);
  {
    // The day snapshot rides in the newest user message, and every step of the loop shares the same prefix.
    const [a, b] = agentBodies;
    const firstUser = a.messages[a.messages.length - 1];
    const snap = firstUser.content.find(c => c.type === 'text' && c.text.includes('<day_snapshot'));
    const samePrefix = b && JSON.stringify(b.messages.slice(0, a.messages.length)) === JSON.stringify(a.messages);
    console.log('agent calls', agentBodies.length, '| snapshot in user msg', !!snap, '| no context field', !('context' in a), '| stable prefix', samePrefix);
    if (!snap || 'context' in a || !samePrefix) errors.push('agent request shape regression');
  }
  await page.getByLabel('Close').first().click().catch(() => page.keyboard.press('Escape'));
  await page.waitForTimeout(800);
  await page.getByTestId('meal-breakfast').evaluate(e => e.scrollIntoView({ block: 'center' }));
  await step(page, '04-developing', 400);
  await step(page, '05-revealed', 4500);
  const statuses = await page.locator('[data-img-status]').evaluateAll(els => els.map(e => e.getAttribute('data-img-status')));
  console.log('img statuses', statuses.join(','), 'imageCalls', imageCalls);

  // open the muffin → hero should use the generated image
  await page.getByText('Blueberry muffin').first().click();
  await step(page, '06-food-hero', 1200);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(700);

  // Photo → vision (after a barcode round trip, which used to leave the preview black)
  await page.getByTestId('dock-camera').click();
  await page.waitForTimeout(1500);
  const videoLive = () => page.evaluate(() => { const v = document.querySelector('video'); return !!(v && v.srcObject && v.srcObject.active && !v.paused && v.videoWidth); });
  console.log('video live (photo)', await videoLive());
  await page.getByText('Barcode', { exact: true }).click();
  await page.waitForTimeout(1500);
  console.log('video live (barcode)', await videoLive());
  await page.getByText('Photo', { exact: true }).click();
  await page.waitForTimeout(900);
  const liveAgain = await videoLive();
  console.log('video live (back to photo)', liveAgain);
  if (!liveAgain) errors.push('camera preview black after barcode → photo');
  await step(page, '06b-camera-after-barcode', 200);
  await page.getByTestId('shutter').click();
  await step(page, '07-analyzing', 600);
  await step(page, '08-vision-results', 2400);
  await page.getByTestId('photo-add').click();
  await step(page, '09-after-photo', 1800);
  await step(page, '10-after-photo-images', 4000);

  console.log('ERRORS:\n' + errors.slice(0, 15).join('\n'));
  await browser.close();
})().catch(e => { console.error('FAILED', e.message.split('\n').slice(0, 6).join('\n')); process.exit(1); });
