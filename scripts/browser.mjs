import { chromium } from "playwright";
import { readFileSync } from "node:fs";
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
  await click("Wild Cherry");
  await page.getByLabel("Another flavor").fill("Hood River Pear");
  await click("Add flavor");
  await page
    .getByLabel("Photo library")
    .setInputFiles(["public/192.png", "public/512.png"]);
  await click("Enlarge photo 2");
  await page.getByAltText("Enlarged visit").waitFor();
  await click("Close photo");
  await click("Remove photo 1");
  await click("Add purchase");
  await page.getByLabel("Item").fill("Chips");
  await page.getByLabel("Original $").fill("4.25");
  await page.getByLabel("Paid $").fill("1.25");
  await click("Save visit");
  await check("Visit history · 70/100");
  await click("Log visit");
  await click("Hood River Pear");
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
  const backup = JSON.parse(readFileSync(path, "utf8"));
  assert.equal(backup.version, 2);
  assert.equal(backup.visits[1].photos.length, 1);
  assert.match(backup.visits[1].photos[0], /^data:image\/jpeg;base64,/);
  const legacy = {
    version: 1,
    weights: backup.weights,
    visits: backup.visits.map(({ flavors, photos, ...v }) => v),
  };
  await click("Leaderboard");
  await page.locator("td button").first().click();
  await page.locator("summary").first().click();
  page.on("dialog", (d) => d.accept());
  await click("Delete");
  assert.equal(await page.locator("summary").count(), 1);
  await click("Close");
  await click("Settings");
  await page
    .locator("#file")
    .setInputFiles({
      name: "legacy.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(legacy)),
    });
  await click("Slurpees");
  await page.getByText(/0 flavors discovered/).waitFor();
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
  await click("Slurpees");
  await page.getByText(/2 flavors discovered/).waitFor();
  await page.screenshot({ path: "/tmp/balex-finder.png" });
  await click("Seen once");
  assert.equal(await page.locator(".finder summary").count(), 1);
  await click("All");
  await page.getByPlaceholder("Search flavors").fill("pear");
  await page.locator(".spot").first().click();
  await page.getByText("2 flavors · 1 photo").click();
  await click("Enlarge photo 1");
  await page.getByAltText("Enlarged visit").evaluate((img) => img.decode());
  assert.equal(
    await page
      .getByAltText("Enlarged visit")
      .evaluate((img) => img.naturalWidth),
    512,
  );
  await click("Close photo");
  await click("Edit");
  await click("Remove photo 1");
  await click("Wild Cherry");
  await click("Save visit");
  await page.getByText("1 flavor · 0 photos", { exact: true }).nth(1).waitFor();
  assert.equal(
    await page.getByText("1 flavor · 0 photos", { exact: true }).count(),
    2,
  );
  await click("Close");
  await click("Badges");
  await check("Rare Specimen");
  await page.context().setOffline(false);
  const upgrade = await browser.newPage();
  await upgrade.addInitScript(
    (d) => localStorage.setItem("balex-v1", JSON.stringify(d)),
    legacy,
  );
  await upgrade.goto("http://localhost:4173/", {
    waitUntil: "domcontentloaded",
  });
  await upgrade.getByText("$3.00", { exact: true }).waitFor({ timeout: 5000 });
  assert.equal(
    await upgrade.evaluate(() => localStorage.getItem("balex-v1")),
    null,
  );
  console.log("Passed photos, flavors, Finder, migration and legacy backups");
  console.log("Passed visit CRUD, scoring, backup restore and offline reload");
} finally {
  await browser.close();
}
