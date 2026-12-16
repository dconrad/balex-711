import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch(
  process.env.EDGE ? { channel: "msedge" } : {},
);
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  page.on("pageerror", console.error);
  const click = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  const check = async (t) =>
    page.getByText(t, { exact: true }).first().waitFor();
  await page.goto("http://localhost:4173/", { waitUntil: "domcontentloaded" });
  await check("Store map");
  await page.waitForTimeout(1200);
  await page.screenshot({ path: "/tmp/balex-mobile.png" });
  console.log("tiles", await page.locator(".leaflet-tile-loaded").count());
  await click("Random destination");
  await click("Log visit");
  await click("Bargains 5");
  await click("Add purchase");
  await page.getByLabel("Item").fill("Chips");
  await page.getByLabel("Original $").fill("4.25");
  await page.getByLabel("Paid $").fill("1.25");
  await click("Save visit");
  await check("Visit history · 70/100");
  await click("Log visit");
  await click("Save visit");
  await check("Visit history · 65/100");
  await page.locator("summary").first().click();
  await click("Edit");
  await click("Bargains 5");
  await click("Save visit");
  await check("Visit history · 70/100");
  await click("Close");
  await check("$3.00");
  await click("Settings");
  const download = page.waitForEvent("download");
  await click("Export JSON");
  const path = await (await download).path();
  await click("Leaderboard");
  await page.locator("td button").first().click();
  await page.locator("summary").first().click();
  page.on("dialog", (d) => d.accept());
  await click("Delete");
  assert.equal(await page.locator("summary").count(), 1);
  await click("Close");
  await click("Settings");
  await page.locator("#file").setInputFiles(path);
  await click("Map");
  await check("2");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  page.on("requestfailed", (r) => {
    if (r.url().includes("localhost")) console.log(r.url(), r.failure());
  });
  await page.context().setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  console.log(await page.locator("body").innerText());
  await check("$3.00");
  await check("2");
  assert.equal(await page.locator(".pin.green").count(), 1);
  console.log("Passed visit CRUD, scoring, backup restore and offline reload");
} finally {
  await browser.close();
}
