import assert from "node:assert/strict";
import test from "node:test";
import { chromium } from "playwright-core";

// With Chrome and db:seed:rider fixtures, run from src:
// node --env-file=.env --test --test-concurrency=1 tests/rider-touch-targets.browser.mjs
test("Rider stop links and disclosures meet N04 at 360 × 800", async (t) => {
  const origin = new URL(process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000");
  assert.ok(["localhost", "127.0.0.1"].includes(origin.hostname));
  assert.ok(process.env.VEYLO_PA4_DEMO_PASSWORD, "Set the local Rider fixture password");
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({
    viewport: { width: 360, height: 800 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true,
  });
  page.setDefaultTimeout(15000);
  const stop = "/rider/shifts/shift-pa4-a01/stops/stop-pa4-a01";
  await page.goto(new URL(stop, origin).href);
  await page.getByLabel("Email").fill("rider-pa4-a@example.test");
  await page.getByLabel("Password").fill(process.env.VEYLO_PA4_DEMO_PASSWORD);
  const signIn = page.waitForResponse(response => response.url().endsWith("/api/auth/sign-in/email"));
  await page.getByRole("button", { name: "Sign in" }).click();
  assert.equal((await signIn).status(), 200, "Rider fixture sign-in");
  await page.waitForURL(new URL(stop, origin).href);

  const home = page.getByRole("link", { name: "Veylo rider home" });
  assert.equal(await home.getAttribute("href"), "/rider");
  const measurements = [];
  async function measure(label, target) {
    await target.waitFor({ state: "visible" });
    const { width, height } = await target.boundingBox();
    measurements.push({ label, width, height });
  }
  async function checkViewport() {
    assert.deepEqual(await page.evaluate(() => [
      innerWidth, innerHeight, document.documentElement.scrollWidth,
    ]), [360, 800, 360]);
  }

  await measure("Home", home);
  await checkViewport();
  for (const label of ["Delivery details", "Published location guide"]) {
    const summary = page.locator("summary").filter({ hasText: label });
    const disclosure = page.locator("details").filter({ has: summary });
    const isOpen = () => disclosure.evaluate(element => element.open);
    const initiallyOpen = await isOpen();
    for (let i = 0; i < 2; i++) {
      const open = await isOpen();
      await measure(label + (open ? " (open)" : " (closed)"), summary);
      if (label === "Delivery details") {
        const phone = disclosure.getByRole("link");
        assert.equal(await phone.count(), open ? 1 : 0);
        if (open) {
          await measure("Phone", phone);
          assert.equal(await phone.getAttribute("href"), "tel:" + (await phone.innerText()).trim());
        }
        await summary.tap();
      } else {
        assert.equal(await disclosure.getByText("Synthetic guide: use the signed visitor entrance.").isVisible(), open);
        await summary.press("Enter");
      }
      assert.equal(await isOpen(), !open);
      await checkViewport();
    }
    assert.equal(await isOpen(), initiallyOpen);
  }
  t.diagnostic(JSON.stringify(measurements));
  assert.deepEqual(measurements.filter(({ width, height }) => width < 44 || height < 44), []);
});
