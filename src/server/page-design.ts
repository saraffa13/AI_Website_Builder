import { z } from "zod";
import { make, schema, type Style, type Block } from "@/lib/model";
import { palettes, paletteNames, type Palette } from "@/lib/palettes";

export const plan = z.object({
  brand: z.string(),
  eyebrow: z.string(),
  headline: z.string(),
  description: z.string(),
  button: z.string(),
  contact: z.string(),
  palette: z.enum(paletteNames),
  hero: z.enum(["bold", "dark", "editorial", "coast", "house", "cabin"]),
  font: z.enum(["Inter", "Georgia"]),
  sections: z.array(
    z.object({
      type: z.enum(["Feature Cards", "Testimonials", "Pricing", "FAQ"]),
      label: z.string(),
      text: z.string(),
      detail: z.string(),
    }),
  ),
});
export const system = `Design a distinctive landing page for the user's brief. Write specific, concise copy in their language. Supply a short brand, a 2-5 word category eyebrow, a headline under 50 characters, one supporting sentence, a short contact CTA and a contact heading.
Select the most relevant palette: Cobalt blue/lime, Citrus lime/orange, Orchid violet/pink, Lagoon teal/mint, Ember orange/gold, Rose berry/peach. Use Georgia for elegant editorial brands or Inter for modern ones. Choose a hero: bold for vivid centered type, dark for high contrast, editorial for asymmetric typography. For a split photo layout only choose coast (sea), house (architecture) or cabin (forest lodge) when the image fits the subject.
Include 1-8 relevant sections in the requested order. Use a short navigation label for each. Feature Cards can present services, menu items, projects or benefits. Give them a section title in text and three specific items in detail separated by |, each formatted Title :: one useful sentence. FAQ uses question and answer, Pricing uses plan and price, Testimonials uses quote and attribution. Never invent endorsements, metrics or prices. Use plain text.`;

// WCAG relative luminance. Prefer a brand color when it has sufficient contrast.
export function contrast(a: string, b: string) {
  function luminance(hex: string) {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  const x = luminance(a),
    y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

type Plan = z.infer<typeof plan>;
export function designPage(page: Plan, override?: Palette) {
  const { deep, bright, accent, tint } = palettes[override ?? page.palette];
  function surface(background: string, preferred = deep) {
    const color = [preferred, "#ffffff", "#000000"].find(
      (c) => contrast(background, c) >= 4.5,
    )!;
    return { background, color };
  }
  const { hero, font } = page;
  const photo = hero === "house" || hero === "coast" || hero === "cabin";
  const centered = hero === "bold" || hero === "dark";
  const heroFill =
    hero === "dark" ? deep : hero === "editorial" ? tint : bright;
  const heroStyle = surface(heroFill, hero === "dark" ? accent : deep);
  const heading: Style = {
    fontFamily: font,
    fontWeight: font === "Georgia" ? 400 : 650,
  };
  const radius = font === "Georgia" ? 4 : 24;
  const inset = { paddingX: 68, padding: 76 };
  const links = page.sections
    .slice(0, 8)
    .map((s, i) => ({
      label: s.label.trim() || s.type,
      href: "#section-" + (i + 1),
      look: "Text" as const,
      hover: "Underline" as const,
    }))
    .filter((s, i, all) => all.findIndex((t) => t.label === s.label) === i)
    .slice(0, 3);
  const nav = make(
    "Navbar",
    { text: page.brand, detail: "Contact" },
    { ...heroStyle, fontSize: 18, padding: 24, paddingX: 68 },
  );
  nav.navigation = [
    ...links,
    { label: "Contact", href: "#contact", look: "Filled", hover: "Lift" },
  ];
  const title = make(
    "Heading",
    { text: page.headline },
    { ...heading, fontSize: photo ? 64 : page.headline.length > 38 ? 78 : 96 },
    [],
    "Headline",
  );
  title.tablet = { fontSize: photo ? 52 : 72 };
  title.mobile = { fontSize: 56 };
  const button = make(
    "Button",
    { text: page.button },
    {
      ...surface(contrast(heroFill, accent) >= 3 ? accent : deep),
      borderRadius: radius * 2,
      paddingX: 28,
      padding: 17,
      fontSize: 19,
    },
  );
  button.events = { hover: "Lift" };
  const copy = [
    make(
      "Paragraph",
      { text: page.eyebrow },
      { fontWeight: 650, fontSize: 17 },
      [],
      "Category",
    ),
    title,
    make(
      "Paragraph",
      { text: page.description },
      { fontSize: 22 },
      [],
      "Introduction",
    ),
    button,
  ];
  let lead: Block;
  if (photo) {
    const image = make(
      "Image",
      { image: "/" + hero + ".webp", text: "" },
      { borderRadius: radius },
      [],
      "Cover photo",
    );
    lead = make(
      "Grid",
      {},
      { ...heroStyle, ...inset, gap: 48 },
      [
        make(
          "Container",
          {},
          { padding: 0, paddingX: 0, gap: 26 },
          copy,
          "Introduction group",
        ),
        make("Container", {}, { padding: 0, paddingX: 0 }, [image], "Cover"),
      ],
      "Hero",
    );
  } else {
    lead = make(
      "Section",
      {},
      {
        ...heroStyle,
        ...inset,
        paddingX: centered ? 145 : 68,
        padding: 100,
        minHeight: 555,
        gap: 28,
        textAlign: centered ? "center" : "left",
      },
      copy,
      "Hero",
    );
  }
  lead.tablet = { paddingX: 44, padding: 62, minHeight: 420 };
  lead.mobile = { paddingX: 26, padding: 54, minHeight: 0, gap: 26 };

  const sections = page.sections.slice(0, 8).map((s, i) => {
    const name = "Section " + (i + 1);
    const fill =
      i % 2 === 0 ? (heroFill === tint ? "#ffffff" : tint) : "#ffffff";
    if (s.type === "Feature Cards") {
      const items = s.detail
        .split("|")
        .filter((t) => t.trim())
        .slice(0, 6);
      const cards = items.map((item, j) => {
        const [title, ...body] = item.split("::");
        const parts = [
          make(
            "Paragraph",
            { text: String(j + 1).padStart(2, "0") },
            { fontSize: 17, fontWeight: 600 },
            [],
            name + " Index " + j,
          ),
          make(
            "Heading",
            { text: title.trim() },
            { ...heading, fontSize: 32 },
            [],
            name + " Title " + j,
          ),
        ];
        if (body.length)
          parts.push(
            make(
              "Paragraph",
              { text: body.join("::").trim() },
              { fontSize: 19 },
              [],
              name + " Copy " + j,
            ),
          );
        return make(
          "Container",
          {},
          {
            ...surface([deep, accent, bright][j % 3]),
            padding: 32,
            paddingX: 28,
            gap: 18,
            minHeight: 240,
            borderRadius: radius,
            justify: "start",
          },
          parts,
          name + " Card " + j,
        );
      });
      const row = make(
        cards.length > 3 ? "Grid" : "Container",
        {},
        { direction: "row", padding: 0, paddingX: 0, gap: 16 },
        cards,
        name + " Cards",
      );
      if (cards.length <= 3)
        for (const card of cards) {
          card.desktop.width = { value: 100 / cards.length, unit: "%" };
          card.mobile.width = "auto";
        }
      return make(
        "Section",
        {},
        { ...surface(fill), ...inset, gap: 34 },
        [
          make(
            "Heading",
            { text: s.text },
            { ...heading, fontSize: 49 },
            [],
            name + " Heading",
          ),
          row,
        ],
        name,
      );
    }
    const style: Style =
      s.type === "Testimonials"
        ? {
            ...surface(deep, accent),
            ...heading,
            fontSize: 38,
            textAlign: "center",
          }
        : s.type === "Pricing"
          ? { ...surface(accent), fontSize: 28, fontWeight: 600 }
          : { ...surface(fill), fontSize: 22, padding: 34 };
    return make(
      s.type,
      { text: s.text, detail: s.detail },
      { ...inset, ...style },
      [],
      name,
    );
  });
  const nodes = [
    nav,
    lead,
    ...sections,
    make(
      "Contact Form",
      { text: page.contact },
      { ...surface(tint), ...inset, fontSize: 23 },
      [],
      "Contact",
    ),
    make(
      "Footer",
      { text: page.brand },
      { ...surface(deep, accent), paddingX: 68, padding: 38, fontWeight: 650 },
      [],
      "Footer",
    ),
  ];
  return schema.parse([{ path: "/", nodes }])[0].nodes;
}
