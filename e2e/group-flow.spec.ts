import { expect, test } from "@playwright/test";

/**
 * The core journey: a host records a mix, a friend joins through the invite
 * link on another device, and the group gets a shortlist.
 */
test("host records a mix, a friend adds a track, the mix plays", async ({ browser }) => {
  // --- Host, on their phone -------------------------------------------------
  const host = await browser.newContext();
  const page = await host.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error" && /Content Security Policy|Refused to/i.test(m.text())) errors.push(m.text());
  });

  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("record");
  await page.getByRole("link", { name: /Start a mix/ }).first().click();
  await expect(page).toHaveURL(/\/new$/);

  // Track 01: two people, host's name
  const fewer = page.getByRole("button", { name: "Fewer people" });
  await fewer.click();
  await fewer.click();
  await page.getByPlaceholder("e.g. Sunny").fill("Asha");
  const next = page.getByRole("button", { name: /^Next/ });
  await next.click();

  // Track 02: starting area
  await page.getByText("Madhapur", { exact: false }).first().click();
  await next.click();

  // Track 03: tomorrow evening (never in the past, whatever time CI runs)
  await page.getByRole("button", { name: /Tomorrow/ }).click();
  await page.getByRole("button", { name: /Evening/ }).click();
  await next.click();

  // Track 04: budget (defaults are fine)
  await next.click();

  // Track 05: interests + 18+ confirmation, then record
  await page.getByText("Lake & park walks").click();
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: /Press record/ }).click();

  // Lobby
  await expect(page).toHaveURL(/\/plan\/[\w-]+$/, { timeout: 20_000 });
  await expect(page.getByText("Asha").first()).toBeVisible();
  const inviteUrl = page.url();

  // --- Friend, on a different phone ---------------------------------------
  const friend = await browser.newContext();
  const fpage = await friend.newPage();
  await fpage.goto(inviteUrl);
  await fpage.getByPlaceholder("e.g. Asha").fill("Ravi");
  await fpage.getByText("Forts & monuments").first().click();
  await fpage.getByRole("checkbox").check();
  await fpage.getByRole("button", { name: /Record my track/ }).click();
  await expect(fpage.getByText("Ravi").first()).toBeVisible({ timeout: 15_000 });

  // --- Host sees the friend and plays the mix --------------------------------
  await page.reload();
  await expect(page.getByText("Ravi").first()).toBeVisible({ timeout: 15_000 });
  await page.goto(inviteUrl + "/results");
  await expect(page.getByRole("heading", { name: "The Rally Mix" })).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText(/TITLE TRACK/i).first()).toBeVisible();
  await expect(page.getByRole("link", { name: /WhatsApp/ })).toHaveAttribute("href", /^https:\/\/wa\.me\/\?text=/);

  // The share picture renders as a story-sized PNG.
  const card = await page.request.get(new URL(inviteUrl).pathname.replace(/^\/plan\//, "/api/plans/") + "/card");
  expect(card.status()).toBe(200);
  expect(card.headers()["content-type"]).toContain("image/png");

  // The results link preview names the top pick and points at its own picture.
  const ogImage = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(ogImage).toMatch(/\/api\/plans\/[^/]+\/preview\?v=\d+$/);
  await expect(page.locator('meta[property="og:description"]')).toHaveAttribute("content", /^Top pick: /);
  const preview = await page.request.get(new URL(ogImage!).pathname + new URL(ogImage!).search);
  expect(preview.status()).toBe(200);
  expect(preview.headers()["content-type"]).toContain("image/jpeg");

  expect(errors, "no page errors or CSP violations").toEqual([]);
  await host.close();
  await friend.close();
});

test("legal and credits pages are reachable from the footer", async ({ page }) => {
  await page.goto("/");
  for (const [name, heading] of [
    ["Privacy", "What Rally keeps"],
    ["Terms", "Using Rally"],
    ["Data & credits", "Data & credits"],
  ] as const) {
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(heading);
    await page.goBack();
  }
});

test("language menu switches to Hindi and remembers it", async ({ page }) => {
  await page.goto("/new");
  await page.locator('header button[aria-haspopup="menu"]').click();
  await page.getByRole("menuitemradio", { name: "हिन्दी" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("इस टेप पर कौन-कौन है?");
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("इस टेप पर कौन-कौन है?");
});
