import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { chromium } from "playwright-core";
import { assertDemoDatabaseUrl } from "../prisma/seed-demo-accounts.ts";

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
