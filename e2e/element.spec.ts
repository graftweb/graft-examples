// element/ as an end-to-end scenario: <graft-app>, an app instance as a custom element (defineGraftElement).
import { expect, test } from "@playwright/test";
import { runtime } from "./runtime.js";
import type { Page } from "@playwright/test";

const NOTES = "dev.graft.example.notes";
type Demo = { graftDemo: { host: { instances: Map<string, { appId: string; state: string }> } } };
const instances = (page: Page) =>
  page.evaluate((id) => [...(globalThis as unknown as Demo).graftDemo.host.instances.values()].filter((i) => i.appId === id).map((i) => i.state), NOTES);

test("mount, move, remove and add again", async ({ page }) => {
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto("element/" + runtime());
  await expect(page.locator("#status")).toHaveText("ready", { timeout: 15_000 });
  const el = page.locator("graft-app");
  await expect(el).toHaveAttribute("state", "ready", { timeout: 15_000 });
  // The params attribute is the app's app.context.params; the app calls a host method.
  const app = page.frameLocator("graft-app iframe");
  await expect(app.locator("#who")).toHaveText("· Graft element demo · from an element");
  await expect(app.locator("#overdue")).toHaveText("Acme: 120");

  // Moving the element keeps its instance.
  await page.click("#move");
  await expect(page.locator("#right graft-app")).toHaveAttribute("state", "ready", { timeout: 15_000 });
  await expect(app.locator("#overdue")).toHaveText("Acme: 120");
  expect(await instances(page)).toEqual(["ready"]);

  // Removing it ends the instance; adding it again starts another.
  await page.click("#remove");
  await expect.poll(() => instances(page)).toEqual([]);
  await page.click("#add");
  await expect(page.locator("#left graft-app")).toHaveAttribute("state", "ready", { timeout: 15_000 });
  await expect(app.locator("#who")).toHaveText("· Graft element demo · from an element");
  await expect(page.locator("#log")).toContainText("state booting → ready");
});
