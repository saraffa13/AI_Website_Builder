import { test, expect } from "@playwright/test";
test("asset upload, preview, sitemap and public page navigation", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button("Assets").click();
  await page.locator("input[type=file]").setInputFiles("public/cabin.webp");
  await page.getByAltText("Use uploaded image").click();
  await expect(button("Saved")).toBeVisible();
  await button("Preview").click();
  await page.getByText("View all", { exact: true }).click();
  await expect(page.getByText("All projects", { exact: true })).toBeVisible();
  await button("Exit preview").click();
  await button("Publish").click();
  await button("Publish site").click();
  const url = await page.getByText("Open live website").getAttribute("href");
  const sitemap = await request.get(url + "/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).toContain(url + "/projects");
  const slug = url!.split("/").pop();
  const wildcard = await request.get("/projects", {
    headers: { Host: slug + ".buildflow.test" },
  });
  expect(wildcard.status()).toBe(200);
  expect(await wildcard.text()).toContain("All projects");
  await page.goto(url!);
  const image = page.locator("img.backdrop");
  await expect(image).toHaveAttribute("src", /^\/media\//);
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(100);
  await page.getByText("View all", { exact: true }).click();
  await expect(page).toHaveURL(url + "/projects");
  await expect(page.getByText("All projects", { exact: true })).toBeVisible();
});
