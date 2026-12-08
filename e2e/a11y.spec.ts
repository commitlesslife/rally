import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Automated WCAG 2.1 A/AA checks (axe) on every main screen. */
// Rally honours "reduce motion" (no fade-ins), so axe measures final colours,
// not half-faded text mid-animation.
test.use({ reducedMotion: "reduce" });
async function audit(page: Page, name: string) {
  // Wait until entrance fades have finished, so colours are measured at full opacity.
  await page.waitForFunction(() => document.getAnimations().every((an) => an.playState !== "running"), null, { timeout: 8000 });
  await page.waitForTimeout(400);
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const summary = results.violations.map(
    (v) => `${name}: ${v.id} (${v.impact}) x${v.nodes.length}: ${v.help} -> ${v.nodes[0]?.target.join(" ")}`,
  );
  expect(summary, summary.join("\n")).toEqual([]);
}

async function createPlan(page: Page) {
  const res = await page.request.post("/api/plans", {
    data: {
      cityId: "hyd", outingScope: "local", originLocalityId: "loc_madhapur", originLabel: "Madhapur",
      durationMinutes: 180, groupSize: 2, budgetAmountPaise: 50000, hostLabel: "Asha",
      hostInterests: ["tag_walks"], ageConfirmed: true,
    },
  });
  return (await res.json()) as { shareToken: string };
}

test("landing page", async ({ page }) => {
  await page.goto("/");
  await audit(page, "landing");
});

test("new mix setup", async ({ page }) => {
  await page.goto("/new");
  await audit(page, "new");
});

test("lobby and results", async ({ page }) => {
  const { shareToken } = await createPlan(page);
  await page.goto(`/plan/${shareToken}`);
  await expect(page.getByText("Asha").first()).toBeVisible();
  await audit(page, "lobby");
  await page.goto(`/plan/${shareToken}/results`);
  await expect(page.getByRole("heading", { name: "The Rally Mix" })).toBeVisible();
  await audit(page, "results");
});

test("legal pages", async ({ page }) => {
  for (const path of ["/privacy", "/terms", "/credits"]) {
    await page.goto(path);
    await audit(page, path);
  }
});
