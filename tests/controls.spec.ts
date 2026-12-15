import { test, expect } from "@playwright/test";
test("individual nav links, interactions, nested sizes and hex fills", async ({
  page,
}) => {
  await page.goto("/");
  const btn = (name: string) => page.getByRole("button", { name, exact: true });
  const field = (name: string) => page.getByLabel(name, { exact: true });
  await page.locator("nav").getByText("Studio").click();
  await expect(field("Label")).toHaveValue("Studio");
  await field("Label").fill("Portfolio");
  await expect(field("Link")).toHaveValue("#studio");
  await field("Link").fill("/projects");
  await page
    .getByRole("combobox", { name: "Button style" })
    .selectOption("Outline");
  await page
    .getByRole("combobox", { name: "Hover effect" })
    .selectOption("Lift");
  await btn("Add navigation item").click();
  await field("Label").fill("Another");
  await btn("Move earlier").click();
  await btn("Remove navigation item").click();
  await page.locator(".paper h2").first().click();
  await btn("Events").click();
  await field("Link").fill("https://example.org/studio");
  await field("Open in new tab").check();
  await page
    .getByRole("combobox", { name: "Hover effect" })
    .selectOption("Fade");
  await page.locator(".paper .cta").first().click();
  await field("Link").fill("/projects");
  await page
    .getByRole("combobox", { name: "Hover effect" })
    .selectOption("Grow");
  await btn("Hero Section").click();
  await btn("Insert").click();
  await btn("Container").click();
  await btn("Container").click();
  await btn("Design").click();
  await field("Width unit").selectOption("%");
  await field("Width").fill("50");
  await field("Fill hex").fill("#1862AF");
  await field("Fill hex").blur();
  const inner = page.locator(
    "[data-kind=Hero] [data-kind=Container] [data-kind=Container]",
  );
  await expect(inner.locator("> section")).toHaveCSS(
    "background-color",
    "rgb(24, 98, 175)",
  );
  await btn("mobile").click();
  await field("Width unit").selectOption("px");
  await field("Width").fill("120");
  await expect(inner).toHaveCSS("width", "120px");
  await btn("desktop").click();
  await expect(btn("Saved")).toBeVisible();
  await page.reload();
  await expect(inner).toBeVisible();
  await btn("Preview").click();
  const nav = page.locator("nav").getByText("Portfolio");
  await expect(nav).toHaveAttribute("data-look", "Outline");
  await nav.hover();
  await expect(nav).not.toHaveCSS("transform", "none");
  await page.locator(".paper .cta").first().click();
  await expect(page.getByText("All projects", { exact: true })).toBeVisible();
  await btn("Exit preview").click();
  await btn("Publish").click();
  await btn("Publish site").click();
  const url = await page.getByText("Open live website").getAttribute("href");
  await page.goto(url!);
  await expect(inner.locator("> section")).toHaveCSS(
    "background-color",
    "rgb(24, 98, 175)",
  );
  expect(
    await inner.evaluate((el) => {
      const parent = el.parentElement!;
      const css = getComputedStyle(parent);
      return (
        el.getBoundingClientRect().width /
        (parent.clientWidth -
          parseFloat(css.paddingLeft) -
          parseFloat(css.paddingRight))
      );
    }),
  ).toBeCloseTo(0.5, 2);
  const heading = page.locator("[data-kind=Heading]").first();
  await expect(heading.locator("a")).toHaveAttribute("target", "_blank");
  await expect(heading.locator("a")).toHaveAttribute(
    "href",
    "https://example.org/studio",
  );
  await heading.hover();
  await expect(heading).toHaveCSS("opacity", "0.68");
  await nav.click();
  await expect(page).toHaveURL(url + "/projects");
});
