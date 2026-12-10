import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { TRIP } from "./helpers";

const PAGES = [
  "/", "/card", "/pricing", "/privacy", "/login", "/app", "/app/card", "/app/settings",
  TRIP, `${TRIP}/expenses`, `${TRIP}/budget`, `${TRIP}/bookings`, `${TRIP}/imports`, `${TRIP}/reports`,
];

for (const path of PAGES) {
  for (const colorScheme of ["light", "dark"] as const) {
    test(`${path.replace(TRIP, "trip")} is accessible and fits in ${colorScheme} mode`, async ({ page }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
      await page.emulateMedia({ colorScheme });
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze();
      expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
      expect(errors).toEqual([]);
    });
  }
}

test("internal links all resolve", async ({ page, request }) => {
  const seen = new Set<string>();
  for (const path of PAGES) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const href of await page.locator("a[href^='/']").evaluateAll((links) => links.map((a) => a.getAttribute("href")!))) {
      seen.add(href.split("#")[0] || "/");
    }
  }
  for (const href of seen) expect((await request.get(href)).status(), href).toBe(200);
});
