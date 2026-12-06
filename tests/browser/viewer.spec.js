import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";

const registry = JSON.parse(
  readFileSync(new URL("../../models/index.json", import.meta.url), "utf8"),
);
const defaultEntry = registry.models.find(
  (entry) => entry.id === registry.defaultModel,
);
const config = JSON.parse(
  readFileSync(new URL(`../../${defaultEntry.config}`, import.meta.url), "utf8"),
);
const tag = `${config.id}-${config.version}`;

for (const device of [
  {
    name: "desktop",
    viewport: { width: 1440, height: 1100 },
    deviceScaleFactor: 1,
  },
  {
    name: "mobile retina",
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
  },
]) {
  test(`${device.name}: released GLB loads and controls work`, async ({
    browser,
  }) => {
    const context = await browser.newContext(device);
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const glbResponse = page.waitForResponse((response) =>
      response.url().endsWith(`${tag}.glb`),
    );
    await page.goto("/model/");
    expect((await glbResponse).status()).toBe(200);
    await expect(page.locator("#viewer")).toHaveClass("ready", {
      timeout: 45_000,
    });
    await expect(page.locator("#loading")).toBeHidden();
    await expect(page.locator("#triangles")).not.toHaveText("—");
    await expect(page.locator("#file-size")).not.toContainText("NaN");
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
    await page.locator("#rotate").click();
    await expect(page.locator("#rotate")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    // Keyboard accessibility: Space on focused canvas toggles auto-rotate.
    await page.locator("#viewer").focus();
    await page.keyboard.press("Space");
    await expect(page.locator("#rotate")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await page.locator("#reset").click();
    await expect(page.locator("#download")).toHaveAttribute(
      "href",
      `/model/models/${tag}.glb`,
    );
    // Loading metadata is insufficient: verify the actual WebGL canvas contains the red model.
    await expect(async () => {
      const png = PNG.sync.read(await page.locator("#viewer").screenshot());
      let redPixels = 0;
      for (let i = 0; i < png.data.length; i += 4) {
        const [r, g, b] = png.data.subarray(i, i + 3);
        if (r > 50 && r > g * 1.5 && r > b * 1.5) redPixels += 1;
      }
      expect(redPixels / (png.width * png.height)).toBeGreaterThan(0.03);
    }).toPass({ timeout: 20_000 });
    await page.screenshot({
      path: `test-results/${device.name.replaceAll(" ", "-")}.png`,
      fullPage: true,
    });
    expect(errors).toEqual([]);
    await context.close();
  });
}

test("missing GLB shows preview and an actionable failure message", async ({
  page,
}) => {
  await page.route("**/*.glb", (route) =>
    route.fulfill({ status: 404, body: "not found" }),
  );
  await page.goto("/model/");
  await expect(page.locator("#viewer-panel")).toHaveClass(/failed/);
  await expect(page.locator("#poster")).toBeVisible();
  await expect(page.locator("#loading-text")).toContainText("刷新页面后重试");
  await expect(page.locator("#rotate")).toBeDisabled();
});

test("reduced motion disables automatic rotation", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/model/");
  await expect(page.locator("#viewer")).toHaveClass("ready", {
    timeout: 45_000,
  });
  await expect(page.locator("#rotate")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
});
