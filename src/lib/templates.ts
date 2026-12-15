import { make as b, type Site, type Kind } from "./model";
export const templates = [
  "Blank",
  "Architecture",
  "SaaS",
  "Portfolio",
  "Agency",
  "Restaurant",
  "Product launch",
  "Startup",
];
const copy = [
  [
    "Relay",
    "Bring your team into focus.",
    "Plan projects and share progress in one calm workspace.",
    "#e4e4fb",
    "Pricing",
  ],
  [
    "Mira Lee",
    "Independent designer\nand art director.",
    "Based in Seoul. Working everywhere.",
    "#f8ded5",
    "Image",
  ],
  [
    "Fieldwork",
    "Ideas into identities.",
    "A brand studio for a changing world.",
    "#d3ee63",
    "Feature Cards",
  ],
  [
    "Oliva",
    "From our garden\nto your table.",
    "Seasonal Italian cooking in the heart of Portland.",
    "#ede7cd",
    "FAQ",
  ],
  [
    "Index 01",
    "Sound in its purest form.",
    "Wireless headphones. Designed for deep listening.",
    "#d5ebef",
    "Pricing",
  ],
  [
    "Carbon Labs",
    "Measure what matters.",
    "Make climate data useful for every decision.",
    "#daf2e2",
    "Testimonials",
  ],
];
export function template(index: number): Site {
  const footer = b(
    "Footer",
    { text: "© 2026 Forma Studio" },
    {},
    [],
    "Contact",
  );
  if (index === 0) return [{ path: "/", nodes: [] }];
  if (index === 1) {
    const hero = b(
      "Hero",
      {},
      { minHeight: 620, color: "#ffffff", overlay: 40, gap: 26, paddingX: 72 },
      [
        b(
          "Heading",
          { text: "Spaces that\ninspire." },
          { fontSize: 92, fontWeight: 500 },
          [],
          "Heading",
        ),
        b(
          "Paragraph",
          {
            text: "An independent architecture studio crafting\ntimeless spaces for modern living.",
          },
          { fontSize: 22 },
          [],
          "Description",
        ),
        b(
          "Button",
          { text: "Explore projects", href: "#projects" },
          { background: "#ffffff", color: "#161616", borderRadius: 50 },
          [],
          "Button",
        ),
      ],
      "Hero Section",
    );
    hero.mobile = { minHeight: 510, paddingX: 24 };
    return [
      {
        path: "/",
        nodes: [
          b(
            "Navbar",
            { text: "Forma", detail: "Projects, Studio, Contact" },
            {},
            [],
            "Navigation",
          ),
          hero,
          b(
            "Section",
            {},
            { padding: 68, paddingX: 72, gap: 36 },
            [
              b(
                "Container",
                {},
                {
                  direction: "row",
                  justify: "space-between",
                  padding: 0,
                  paddingX: 0,
                },
                [
                  b(
                    "Heading",
                    { text: "Selected projects" },
                    { fontSize: 48, fontWeight: 500 },
                  ),
                  b(
                    "Button",
                    { text: "View all", href: "/projects" },
                    { background: "#ffffff", color: "#191919", paddingX: 0 },
                  ),
                ],
                "Section header",
              ),
              b("Grid", {}, { padding: 0, paddingX: 0, gap: 26 }, [
                b("Image"),
                b("Image", { text: "Forest cabin", image: "/cabin.webp" }),
              ]),
            ],
            "Projects",
          ),
          b(
            "Section",
            {},
            { background: "#f5f4ef" },
            [
              b("Heading", { text: "Our studio" }),
              b("Paragraph", {
                text: "Forma is an independent architecture practice rooted in landscape, material and light.",
              }),
            ],
            "Studio",
          ),
          footer,
        ],
      },
      {
        path: "/projects",
        nodes: [
          b("Navbar", { text: "Forma", detail: "Home" }),
          b("Heading", { text: "All projects" }, { padding: 40 }),
          b("Grid", {}, {}, [
            b("Image"),
            b("Image", { text: "Forest cabin", image: "/cabin.webp" }),
            b("Image", { text: "Coastal home", image: "/coast.webp" }),
          ]),
          b("Footer", { text: "© Forma Studio" }),
        ],
      },
    ];
  }
  const [brand, title, body, background, kind] = copy[index - 2];
  return [
    {
      path: "/",
      nodes: [
        b("Navbar", { text: brand, detail: "Overview, Details, Contact" }),
        b(
          "Section",
          {},
          {
            minHeight: 560,
            background,
            textAlign: index % 2 ? "left" : "center",
          },
          [
            b(
              "Heading",
              { text: title },
              { fontSize: 82, fontFamily: index === 5 ? "Georgia" : "Inter" },
            ),
            b("Paragraph", { text: body }),
            b("Button"),
          ],
          "Overview",
        ),
        b(
          "Section",
          {},
          {},
          [
            b(kind as Kind),
            ...(index === 2 ? [b("Feature Cards"), b("Testimonials")] : []),
          ],
          "Details",
        ),
        b("Contact Form", {}, {}, [], "Contact"),
        b("Footer", { text: "© " + brand }),
      ],
    },
  ];
}
