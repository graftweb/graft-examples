// route-host/ and the apps it binds as an end-to-end scenario: route binding (Graft docs/design/07). The host owns
// the history: the apps' navigations are host entries, so the browser's back and forward, reloads and deep links
// reach the apps' routes. A path binding of a single-page app without the SDK, one of a multi-page site, and a
// parameter binding of a side panel.
import { expect, test } from "@playwright/test";
import { runtime } from "./runtime.js";
import type { FrameLocator, Page } from "@playwright/test";

const main = (page: Page): FrameLocator => page.frameLocator("main iframe");
const side = (page: Page): FrameLocator => page.frameLocator("aside iframe");
const path = (page: Page) => new URL(page.url()).pathname + new URL(page.url()).search.replace(/[?&]runtime=[^&]*/, "").replace(/^&/, "?");

async function open(page: Page, at: string) {
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  const rt = runtime();
  await page.goto("route-host/" + at + (rt ? (at.includes("?") ? "&" : "?") + rt.slice(1) : ""));
  await expect(page.locator("#installed")).toContainText("dev.graft.example.shop", { timeout: 20_000 });
}

test("path binding: app links are host entries; back, forward and reload reach the app's routes", async ({ page }) => {
  await open(page, "shop");
  await expect(main(page).locator("#title")).toHaveText("All items", { timeout: 20_000 });
  await main(page).locator("nav a", { hasText: "Lamp" }).click();
  await expect(main(page).locator("#title")).toHaveText("Lamp");
  await expect.poll(() => path(page)).toBe("/route-host/shop/item/1");
  await main(page).locator("nav a", { hasText: "Cart" }).click();
  await expect.poll(() => path(page)).toBe("/route-host/shop/cart");

  await page.goBack();
  await expect(main(page).locator("#title")).toHaveText("Lamp");
  await expect.poll(() => path(page)).toBe("/route-host/shop/item/1");
  await page.goBack();
  await expect(main(page).locator("#title")).toHaveText("All items");
  await page.goForward();
  await expect(main(page).locator("#title")).toHaveText("Lamp");

  // The app's own history.back() goes back in the host's history.
  await main(page).locator("#back").click();
  await expect(main(page).locator("#title")).toHaveText("All items");
  await expect.poll(() => path(page)).toBe("/route-host/shop");

  // A deep link: the app starts at the route of the host URL.
  await open(page, "shop/item/2");
  await expect(main(page).locator("#title")).toHaveText("Chair", { timeout: 20_000 });
  await page.reload();
  await expect(main(page).locator("#title")).toHaveText("Chair", { timeout: 20_000 });
});

test("path binding: the host's parameters stay its own, the app's of the same name get a prefix", async ({ page }) => {
  await open(page, "shop?lang=zh");
  await expect(main(page).locator("#title")).toHaveText("All items", { timeout: 20_000 });
  // The app does not see the host's lang.
  await expect(main(page).locator("#lang")).toHaveCount(0);
  await main(page).locator("nav a", { hasText: "?lang=fr" }).click();
  await expect(main(page).locator("#lang")).toHaveText("lang=fr");
  await expect.poll(() => path(page)).toBe("/route-host/shop?lang=zh&app.lang=fr");
  // The search form: a query parameter of the app.
  await main(page).locator("#search input").fill("ch");
  await main(page).locator("#search button").click();
  await expect(main(page).locator("#title")).toHaveText("Results for ch");
  await expect.poll(() => path(page)).toBe("/route-host/shop?lang=zh&q=ch");
});

test("multi-page site: every page is one host entry", async ({ page }) => {
  await open(page, "docs");
  await expect(main(page).locator("#title")).toHaveText("Home", { timeout: 20_000 });
  await main(page).locator("nav a", { hasText: "Install" }).click();
  await expect(main(page).locator("#title")).toHaveText("Install");
  await expect.poll(() => path(page)).toBe("/route-host/docs/guide/install");
  // A GET form.
  await main(page).locator("nav input").fill("lamp");
  await main(page).locator("nav button").click();
  await expect(main(page).locator("#results")).toContainText("lamp");
  await expect.poll(() => path(page)).toBe("/route-host/docs/search?q=lamp");

  await page.goBack();
  await expect(main(page).locator("#title")).toHaveText("Install");
  await page.goBack();
  await expect(main(page).locator("#title")).toHaveText("Home");
  await expect.poll(() => path(page)).toBe("/route-host/docs");
  await page.goForward();
  await expect(main(page).locator("#title")).toHaveText("Install");
});

test("parameter binding next to a path binding: one history, each app follows its part", async ({ page }) => {
  await open(page, "shop");
  await expect(side(page).locator("#message")).toHaveText("Pick a message.", { timeout: 20_000 });
  await expect(side(page).locator("#history")).toContainText("bound (host)");

  await side(page).locator("#list a", { hasText: "Ada" }).click();
  await expect(side(page).locator("#message")).toContainText("ships on Monday");
  await expect.poll(() => path(page)).toBe("/route-host/shop?panel=%2Fm%2F1");
  await main(page).locator("nav a", { hasText: "Chair" }).click();
  await expect.poll(() => path(page)).toBe("/route-host/shop/item/2?panel=%2Fm%2F1");

  // Back undoes the shop's step only; the inbox keeps its message.
  await page.goBack();
  await expect(main(page).locator("#title")).toHaveText("All items");
  await expect(side(page).locator("#message")).toContainText("ships on Monday");
  // Back again undoes the inbox's: the parameter goes, at the inbox's root.
  await page.goBack();
  await expect(side(page).locator("#message")).toHaveText("Pick a message.");
  await expect.poll(() => path(page)).toBe("/route-host/shop");

  // A host link that sets the parameter: the inbox follows without a new document.
  await page.locator("nav a", { hasText: "Inbox: message 2" }).click();
  await expect(side(page).locator("#message")).toContainText("invoice");
});
