import { test, expect } from "@playwright/test";
test("manage projects and reject stale saves", async ({ page, context }) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.getByRole("link", { name: "BuildFlow" }).click();
  await button("List").click();
  await button("Rename").click();
  await page.getByLabel("Project name").fill("Renamed studio");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Rename" })
    .click();
  await expect(page.getByText("Renamed studio", { exact: true })).toBeVisible();
  await button("Duplicate").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Duplicate" })
    .click();
  await expect(page.locator(".paper")).toBeVisible();
  const other = await context.newPage();
  await other.goto(page.url());
  await expect(other.locator(".paper")).toBeVisible();
  await button("Duplicate layer").click();
  await expect(button("Saved")).toBeVisible();
  await other.getByLabel("Delete layer", { exact: true }).click();
  await expect(other.getByText(/Project changed/)).toBeVisible();
  await other.close();
  await page.getByRole("link", { name: "BuildFlow" }).click();
  await page.getByLabel("Search").fill("copy");
  await button("Delete").click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.locator("article.card")).toHaveCount(1);
});
