import { test, expect } from "@playwright/test";
test("account, autosave, isolation and versioned publishing", async ({
  page,
  browser,
}) => {
  const email = "builder-" + crypto.randomUUID() + "@example.com";
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  async function credentials() {
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("sample-password-12");
  }
  await page.goto("/auth");
  await button("Create account").click();
  await credentials();
  await button("Create account").click();
  await button("Sign out").click();
  await credentials();
  await button("Sign in").click();
  await button("New project").click();
  await page.getByLabel("Project name").fill("North studio");
  await button("Create project").click();
  await button("Insert").click();
  await button("Heading").click();
  await button("Content").click();
  const text = page.getByLabel("text", { exact: true });
  await text.fill("Published headline");
  await expect(button("Saved")).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Published headline", { exact: true }),
  ).toBeVisible();
  await button("Publish").click();
  await button("Publish site").click();
  const url = await page
    .getByRole("link", { name: "Open live website" })
    .getAttribute("href");
  const visitor = await browser.newPage();
  await visitor.goto(url!);
  await expect(visitor.getByRole("heading")).toHaveText("Published headline");
  await button("Close").click();
  await button("Content").click();
  await text.fill("Private revision");
  await expect(button("Saved")).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByRole("heading")).toHaveText("Published headline");
  await visitor.goto(page.url());
  await expect(visitor).toHaveURL(/auth/);
  await visitor.goto("/");
  await expect(visitor.locator(".paper")).toBeVisible();
  await visitor.goto(page.url());
  await expect(visitor.getByText(/Page unavailable/)).toBeVisible();
  await button("Publish").click();
  await button("Republish").click();
  await expect(page.getByText(/Version 2/)).toBeVisible();
  await visitor.goto(url!);
  await expect(visitor.getByRole("heading")).toHaveText("Private revision");
  await button("Unpublish").click();
  await expect(button("Publish site")).toBeVisible();
  await visitor.reload();
  await expect(visitor.getByText(/Page unavailable/)).toBeVisible();
  await visitor.close();
});
test("layers, inline editing, responsive canvas and drag", async ({ page }) => {
  await page.goto("/");
  const hero = page.locator(".paper h2").first();
  await hero.dblclick();
  await page.keyboard.type("New studio");
  await page.keyboard.press("Enter");
  await expect(hero).toHaveText("New studio");
  await page.getByLabel("Undo", { exact: true }).click();
  await expect(hero).toContainText("Spaces");
  await page.getByLabel("Redo", { exact: true }).click();
  await expect(hero).toHaveText("New studio");
  await page.getByLabel("mobile", { exact: true }).click();
  await expect(page.locator(".paper")).toHaveCSS("width", "390px");
  await page.getByLabel("desktop", { exact: true }).click();
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  const source = page.getByRole("button", { name: "Heading", exact: true });
  await source.dragTo(hero, { steps: 15 });
  await expect(page.locator(".paper").getByText("New heading")).toBeVisible();
});
