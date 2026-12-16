import { expect, test } from "vitest";
import { designPage, contrast, plan } from "@/server/page-design";
import { palettes, paletteNames } from "@/lib/palettes";
import { flatten, anchor } from "@/lib/model";

test.each(paletteNames)(
  "renders readable %s layouts and valid navigation",
  (palette) => {
    for (const hero of plan.shape.hero.options) {
      const page = plan.parse({
        brand: "North",
        eyebrow: "Product design studio",
        headline: "Design for everyday life.",
        description: "Meet the studio.",
        button: "Get in touch",
        contact: "Start a project",
        palette: "Cobalt",
        hero,
        font: "Georgia",
        sections: [
          {
            type: "Feature Cards",
            label: "Services",
            text: "Our services",
            detail:
              "Brand :: Identity|Digital :: Interfaces|Print :: Packaging",
          },
          { type: "FAQ", label: "FAQ", text: "Where?", detail: "Here" },
          { type: "Pricing", label: "Fees", text: "Plan", detail: "Custom" },
          {
            type: "Testimonials",
            label: "Clients",
            text: "Great",
            detail: "Alex",
          },
        ],
      });
      const nodes = designPage(page, palette);
      const blocks = flatten(nodes);
      const colors = new Set<string>();
      for (const {
        desktop: { background, color },
      } of blocks) {
        if (background && color) {
          colors.add(background);
          expect(contrast(background, color)).toBeGreaterThanOrEqual(4.5);
        }
      }
      expect(colors.has(palettes[palette].accent)).toBe(true);
      expect(colors.size).toBeGreaterThanOrEqual(4);
      expect(
        blocks.filter((b) => b.type === "Heading").length,
      ).toBeGreaterThanOrEqual(5);
      for (const link of nodes[0].navigation!) {
        expect(
          blocks.filter((b) => "#" + anchor(b.name) === link.href),
        ).toHaveLength(1);
      }
    }
  },
);
