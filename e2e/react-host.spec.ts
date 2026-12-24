// react-host/ and apps/react-tasks/ as an end-to-end scenario: a React host and a React app, through the bindings of
// @graftweb/react (GraftHostProvider, GraftApp, useHostMethod, useHostEvent, useInstance; GraftProvider,
// useGraftContext, useGraftMethod, useGraftEvent, useStorageFile).
import { expect, test } from "@playwright/test";
import { runtime } from "./runtime.js";
import type { FrameLocator, Page } from "@playwright/test";

const tasks = (page: Page): FrameLocator => page.frameLocator("main iframe");
const log = (page: Page) => page.locator("#log");

async function open(page: Page) {
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto("react-host/" + runtime());
  await expect(page.locator("#state")).toHaveText("ready", { timeout: 20_000 });
  await expect(log(page)).toContainText("installed dev.graft.example.tasks 0.1.0");
}

async function add(page: Page, text: string) {
  const field = tasks(page).locator("#text");
  await field.click();
  await field.fill(text);
  await expect(field).toHaveValue(text);
  await tasks(page).locator("#add").click();
  await expect(tasks(page).locator("#tasks li", { hasText: text })).toBeVisible();
}

test.afterEach(async ({ page }, info) => {
  if (info.status !== info.expectedStatus) console.log("host log:\n" + (await log(page).innerText().catch(() => "")));
});

test("params, host methods and events, app methods, storage", async ({ page }) => {
  await open(page);
  // A host method (useHostMethod) and the launch params (GraftApp params → useGraftContext).
  await expect(tasks(page).locator("#title")).toHaveText("Today · Ada");
  // A change of params reaches the running app.
  await page.fill("#list", "Groceries");
  await expect(tasks(page).locator("#title")).toHaveText("Groceries · Ada");

  // The app's storage (useStorageFile) and an app event the host follows (useHostEvent).
  await add(page, "milk");
  await add(page, "bread");
  await expect(log(page)).toContainText("tasks.added from dev.graft.example.tasks: bread");
  // An app method the host calls (useGraftMethod, through useInstance).
  await page.click("#count");
  await expect(log(page)).toContainText("tasks.count → 2");

  // A host event the app follows (useGraftEvent).
  // The checkbox follows the stored list: checked once the write is done.
  const milk = tasks(page).locator("#tasks li", { hasText: "milk" }).locator("input");
  await milk.click();
  await expect(milk).toBeChecked();
  await page.click("#clear");
  await expect(tasks(page).locator("#tasks li")).toHaveText(["bread"]);
});

test("keepAlive: hiding the app hibernates it, showing it resumes it with its data", async ({ page }) => {
  await open(page);
  await add(page, "kept");
  await page.click("#toggle");
  await expect(page.locator("main iframe")).toHaveCount(0);
  await expect(page.locator("#state")).toHaveText("hibernated");
  await page.click("#toggle");
  await expect(page.locator("#state")).toHaveText("ready", { timeout: 15_000 });
  await expect(tasks(page).locator("#tasks li", { hasText: "kept" })).toBeVisible();
});
