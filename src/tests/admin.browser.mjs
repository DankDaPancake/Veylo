import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { PrismaPg } from "@prisma/adapter-pg";
import { chromium } from "playwright-core";
import { PrismaClient } from "../generated/prisma/client.ts";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";
import { signInAt } from "./helpers/sign-in.mjs";

test("UC02–04 account lifecycle, hub validation, reload and audit filters", async t => {
  assertDemoDatabaseUrl(process.env.DATABASE_URL ?? "");
  const baseURL = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000";
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL });
  page.setDefaultTimeout(12000);
  const button = name => page.getByRole("button", { name, exact: true });
  const field = name => ["Role", "Hub"].includes(name)
    ? page.getByRole("combobox", { name, exact: true })
    : page.getByLabel(name, { exact: true });
  await page.goto("/admin/accounts");
  await page.waitForURL("**/sign-in?next=/admin/accounts");
  await field("Email").fill("admin@example.test");
  await field("Password").fill("Veylo-PA3-demo-only!");
  await button("Sign in").click();
  await page.waitForURL("**/admin/accounts");
  await button("New account").focus();
  await page.keyboard.press("Enter");
  await field("Name").waitFor();
  assert.equal(await field("Name").evaluate(input => input === document.activeElement), true);
  await field("Name").fill("Sample Staff");
  await field("Email").fill("dispatcher-a@example.test");
  await field("Initial password").fill(randomUUID());
  await field("Role").selectOption("DISPATCHER");
  await button("Create account").click();
  assert.equal(await field("Hub").evaluate(input => input.validity.valueMissing), true);
  await field("Hub").selectOption({ index: 1 });
  await button("Create account").click();
  await page.getByText("This email is already in use.").waitFor();
  assert.equal(await field("Name").inputValue(), "Sample Staff");
  assert.equal(await field("Initial password").inputValue(), "");
  const email = `browser-${randomUUID()}@example.invalid`;
  await field("Email").fill(email);
  await field("Initial password").fill(randomUUID());
  await button("Create account").click();
  const row = page.getByRole("listitem").filter({ hasText: email });
  await row.getByRole("button", { name: "Edit" }).click();
  await field("Role").selectOption("RIDER");
  await button("Save changes").click();
  await row.getByText("Rider", { exact: true }).waitFor();
  await row.getByRole("button", { name: "Deactivate" }).click();
  await page.keyboard.press("Escape");
  await row.getByText("Active", { exact: true }).waitFor();
  await row.getByRole("button", { name: "Deactivate" }).click();
  await button("Confirm deactivation").click();
  await row.getByText("Inactive", { exact: true }).waitFor();
  await page.setViewportSize({ width: 360, height: 800 });
  await page.reload();
  await row.getByText("Inactive", { exact: true }).waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.getByRole("link", { name: "Veylo" }).click();
  await page.getByRole("link", { name: "Staff accounts" }).waitFor();
  await page.getByRole("link", { name: "Hub settings" }).click();
  const area = field("Service area");
  const original = await area.inputValue();
  await area.fill("Synthetic area");
  const name = field("Hub name");
  const previous = await name.inputValue();
  await name.fill("   ");
  await button("Save settings").click();
  await page.getByRole("alert").waitFor();
  assert.equal(await area.inputValue(), "Synthetic area");
  await name.fill(previous);
  await button("Save settings").click();
  await page.getByText("Settings saved.").waitFor();
  await page.reload();
  assert.equal(await area.inputValue(), "Synthetic area");
  await area.fill(original);
  await button("Save settings").click();
  await page.getByText("Settings saved.").waitFor();
  await page.getByRole("link", { name: "Audit log" }).click();
  await page.getByText("hub-updated", { exact: true }).first().waitFor();
  await field("Actor ID").fill(randomUUID());
  await button("Filter").click();
  await page.getByText("No matching events.").waitFor();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await page.getByText("hub-updated", { exact: true }).first().waitFor();
  const duplicateFilters = [
    ["actorId=unknown&actorId=ignored", 200, "No matching events."],
    ["action=unknown&action=hub-updated", 200, "No matching events."],
    ["from=2026-02-30&from=2026-03-01", 400, "Enter a valid date."],
    ["to=2026-02-30&to=2026-03-01", 400, "Enter a valid date."],
  ];
  for (const [query, status, text] of duplicateFilters) {
    const response = await page.request.get(`/api/admin/audit?${query}`);
    assert.equal(response.status(), status);
    assert.deepEqual(await response.json(), status === 200 ? [] : {
      code: "INVALID_DATE", field: query.split("=")[0], message: text,
    });
    await page.goto(`/admin/audit?${query}`);
    await page.getByText(text, { exact: true }).waitFor();
  }
});

const adminEmail = "admin@example.test";
const adminPassword = "Veylo-PA3-demo-only!";

async function openAdminPage(t, path, email = adminEmail, password = adminPassword) {
  assertDemoDatabaseUrl(process.env.DATABASE_URL ?? "");
  const baseURL = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000";
  assert.ok(["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ baseURL });
  page.setDefaultTimeout(8000);
  const cookie = await signInAt(baseURL, email, password);
  await page.context().addCookies(cookie.split("; ").map(entry => {
    const separator = entry.indexOf("=");
    return { name: entry.slice(0, separator), value: entry.slice(separator + 1), url: baseURL };
  }));
  await page.goto(path);
  return page;
}

test("Staff accounts exposes the shared Administration navigation", async t => {
  const page = await openAdminPage(t, "/admin/accounts");
  const nav = page.getByRole("navigation", { name: "Administration" });
  assert.equal(await nav.getByRole("link", { name: "Staff accounts" }).getAttribute("aria-current", { timeout: 2500 }), "page");
  assert.equal(await page.getByRole("heading", { level: 1, name: "Staff accounts", exact: true }).count(), 1);
  assert.equal(await nav.getByRole("link", { name: "Audit log" }).getAttribute("href"), "/admin/audit");
  await nav.getByRole("link", { name: "Hub settings" }).click();
  await page.waitForURL("**/admin/hub");
});

test("Hub settings submits only once while the first save is pending", async t => {
  const page = await openAdminPage(t, "/admin/hub");
  const name = page.getByLabel("Hub name", { exact: true });
  const original = await name.inputValue();
  await name.fill(`${original} test`);
  await name.fill(original);

  const { promise: release, resolve } = Promise.withResolvers();
  t.after(resolve);
  await page.route("**/api/admin/hub", async route => {
    await release;
    await route.continue();
  });

  const calls = await name.evaluate(input => {
    const fetch = window.fetch;
    let patches = 0;
    window.fetch = (url, options) => {
      if (url === "/api/admin/hub" && options?.method === "PATCH") patches++;
      return fetch(url, options);
    };
    try {
      for (let i = 0; i < 2; i++) input.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      return patches;
    } finally {
      window.fetch = fetch;
    }
  });
  resolve();
  await page.getByText("Settings saved.", { exact: true }).waitFor();
  assert.equal(calls, 1);
});

for (const status of [401, 403]) {
  test(`Hub settings leaves the form after an authenticated session returns ${status}`, async t => {
    const baseURL = process.env.VEYLO_TEST_URL ?? "http://127.0.0.1:3000";
    assertDemoDatabaseUrl(process.env.DATABASE_URL ?? "");
    assert.ok(["localhost", "127.0.0.1"].includes(new URL(baseURL).hostname));
    const cookie = await signInAt(baseURL, adminEmail, adminPassword);
    const email = `${randomUUID()}@example.invalid`;
    const password = randomUUID();
    const response = await fetch(`${baseURL}/api/admin/accounts`, {
      method: "POST",
      body: JSON.stringify({ name: "Synthetic hub editor", email, password, role: "ADMIN", hubId: null }),
      headers: { origin: new URL(baseURL).origin, cookie, "Content-Type": "application/json" },
    });
    assert.equal(response.status, 201);
    const { id } = await response.json();
    const editor = await openAdminPage(t, "/admin/hub", email, password);
    const name = editor.getByLabel("Hub name", { exact: true });
    const original = await name.inputValue();
    await name.fill(`${original} test`);

    const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
    t.after(() => db.$disconnect());
    if (status === 401) {
      assert.equal((await db.session.deleteMany({ where: { userId: id } })).count, 1);
    } else {
      const hub = await db.hub.findUniqueOrThrow({ where: { code: process.env.VEYLO_OPERATING_HUB_CODE } });
      await db.user.update({ where: { id }, data: { role: "DISPATCHER", hubId: hub.id } });
    }

    const denied = editor.waitForResponse(r => new URL(r.url()).pathname === "/api/admin/hub" && r.request().method() === "PATCH");
    await editor.getByRole("button", { name: "Save settings", exact: true }).click();
    assert.equal((await denied).status(), status);
    if (status === 401) await editor.waitForURL("**/sign-in?next=/admin/hub", { timeout: 2500 });
    await name.waitFor({ state: "detached", timeout: 2500 });
    assert.equal((await db.hub.findUniqueOrThrow({ where: { code: process.env.VEYLO_OPERATING_HUB_CODE } })).name, original);
  });
}
