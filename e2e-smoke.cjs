const { chromium } = require("playwright");
const path = require("node:path");
const { pathToFileURL } = require("node:url");

function assert(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

async function optionExists(page, selector, value) {
  return page.$eval(
    selector,
    (el, v) => Array.from(el.options).some((o) => o.value === v),
    value,
  );
}

async function run() {
  const fileUrl = pathToFileURL(path.join(process.cwd(), "index.html")).href;

  let browser;
  try {
    browser = await chromium.launch({ channel: "msedge", headless: true });
  } catch {
    browser = await chromium.launch({ headless: true });
  }

  const context = await browser.newContext({ acceptDownloads: true });
  const page = await context.newPage();

  try {
    await page.goto(fileUrl);

    await page.waitForSelector("#graphSvg");
    const initialRows = await page.locator("#routesBody tr").count();
    assert(initialRows > 0, "Initial routes table should have rows");

    const nodeCount = await page
      .locator("#graphSvg circle.node-circle")
      .count();
    assert(nodeCount > 0, "Graph visualization should render nodes");

    await page.fill("#newCityName", "PuneTest");
    await page.click("#addCityForm button[type='submit']");
    assert(
      await optionExists(page, "#source", "PuneTest"),
      "Add City failed: PuneTest not in city dropdown",
    );

    await page.selectOption("#routeFrom", "PuneTest");
    await page.selectOption("#routeTo", "Delhi");
    await page.fill("#routeDistance", "100");
    await page.fill("#routeCost", "50");
    await page.fill("#routeDuration", "60");
    await page.click("#addRouteForm button[type='submit']");

    const routeRowCount = await page
      .locator("#routesBody tr", { hasText: "PuneTest" })
      .count();
    assert(routeRowCount > 0, "Add Route failed: route row not found");

    await page.selectOption("#removeRouteFrom", "PuneTest");
    await page.selectOption("#removeRouteTo", "Delhi");
    await page.click("#removeRouteForm button[type='submit']");

    const routeRowAfterDelete = await page
      .locator("#routesBody tr", { hasText: "PuneTest" })
      .count();
    assert(routeRowAfterDelete === 0, "Remove Route failed: row still present");

    await page.selectOption("#removeCityName", "PuneTest");
    await page.click("#removeCityForm button[type='submit']");
    assert(
      !(await optionExists(page, "#source", "PuneTest")),
      "Remove City failed: PuneTest still in dropdown",
    );

    const downloadPromise = page.waitForEvent("download");
    await page.click("#btnSaveFile");
    const download = await downloadPromise;
    assert(
      download.suggestedFilename().toLowerCase().includes("flight_graph"),
      "Save Graph did not trigger expected download",
    );

    const uploadPayload = {
      cities: ["A", "B"],
      routes: [{ from: "A", to: "B", distance: 10, cost: 20, duration: 30 }],
    };

    await page.setInputFiles("#loadGraphFile", {
      name: "import_graph.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(uploadPayload, null, 2), "utf-8"),
    });

    assert(
      await optionExists(page, "#source", "A"),
      "Load Graph failed: city A missing",
    );
    assert(
      await optionExists(page, "#source", "B"),
      "Load Graph failed: city B missing",
    );

    await page.reload();
    assert(
      await optionExists(page, "#source", "A"),
      "Persistent storage failed: loaded graph not retained after reload",
    );

    console.log("PASS: All smoke checks succeeded.");
  } finally {
    await context.close();
    await browser.close();
  }
}

run().catch((err) => {
  console.error("FAIL:", err.message);
  process.exit(1);
});
