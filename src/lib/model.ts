import { z } from "zod";
export const registry = {
  Navbar: { text: "Studio", detail: "Work, About, Contact" },
  Hero: { image: "/coast.webp" },
  Heading: { text: "New heading" },
  Paragraph: { text: "Write something here." },
  Button: { text: "Get in touch", href: "#contact" },
  Image: { image: "/house.webp", text: "Courtyard house" },
  Container: {},
  Section: {},
  Grid: {},
  "Feature Cards": {
    text: "What we offer",
    detail: "Design | Strategy | Development",
  },
  Testimonials: { text: "A wonderful experience.", detail: "Alex Chen" },
  Pricing: { text: "Standard", detail: "$29 / month" },
  FAQ: { text: "How does it work?", detail: "Choose a plan to get started." },
  "Contact Form": { text: "Get in touch", email: "hello@example.com" },
  Footer: { text: "© Studio" },
};
export type Kind = keyof typeof registry;
export const kinds = Object.keys(registry) as Kind[];
export const accepts = (k: Kind) =>
  ["Hero", "Container", "Section", "Grid"].includes(k);
const color = z.string().regex(/^#[a-f0-9]{6}$/i);
const dimension = z.number().min(0).max(2000);
export const destination = z
  .string()
  .max(500)
  .refine((value) => {
    if (!value) return true;
    if (/[\s\\\x00-\x1f]/.test(value)) return false;
    if (/^(#|mailto:|tel:|\/(?!\/))/i.test(value)) return true;
    return /^https?:\/\//i.test(value) && URL.canParse(value);
  }, "Use a web address, /page, #section, mailto: or tel: link.");
export const effects = [
  "None",
  "Lift",
  "Grow",
  "Fade",
  "Shadow",
  "Underline",
] as const;
const interaction = z.strictObject({
  href: destination.optional(),
  newTab: z.boolean().optional(),
  hover: z.enum(effects).optional(),
});
const item = interaction.extend({
  label: z.string().max(2000),
  href: destination,
  look: z.enum(["Text", "Outline", "Filled"]),
});
export type NavItem = z.infer<typeof item>;
export type Interaction = z.infer<typeof interaction>;
export const style = z
  .strictObject({
    color,
    background: color,
    padding: dimension,
    paddingX: dimension,
    gap: dimension,
    minHeight: dimension,
    fontSize: dimension,
    fontFamily: z.enum(["Inter", "Georgia", "Arial", "monospace"]),
    fontWeight: z.number().min(100).max(900),
    textAlign: z.enum(["left", "center", "right"]),
    borderWidth: dimension,
    borderRadius: dimension,
    borderColor: color,
    direction: z.enum(["column", "row"]),
    justify: z.enum(["start", "center", "end", "space-between"]),
    overlay: z.number().min(0).max(100),
    hidden: z.boolean(),
    width: z.union([
      z.literal("auto"),
      z
        .strictObject({
          value: z.number().min(1).max(5000),
          unit: z.enum(["%", "px"]),
        })
        .refine((w) => w.unit === "px" || w.value <= 100),
    ]),
  })
  .partial();
export type Style = z.infer<typeof style>;
const props = z
  .strictObject({
    text: z.string().max(2000),
    detail: z.string().max(2000),
    image: z
      .string()
      .max(1200)
      .regex(/^(https:\/\/[^\s"'()\\]+|\/[a-zA-Z0-9._/-]+)$/)
      .refine((x) => !x.startsWith("//")),
    href: destination,
    email: z.email(),
  })
  .partial();
export type Block = {
  id: string;
  type: Kind;
  name: string;
  props: z.infer<typeof props>;
  navigation?: NavItem[];
  events?: Interaction;
  desktop: Style;
  tablet: Style;
  mobile: Style;
  children: Block[];
};
export const block: z.ZodType<Block> = z.lazy(() =>
  z
    .strictObject({
      id: z.uuid(),
      name: z.string().max(70),
      type: z.enum(kinds),
      props,
      navigation: z.array(item).max(30).optional(),
      events: interaction.optional(),
      desktop: style,
      tablet: style,
      mobile: style,
      children: z.array(block).max(300),
    })
    .refine(
      (n) =>
        (!n.navigation || n.type === "Navbar") &&
        (accepts(n.type) || !n.children.length) &&
        Object.keys(n.props).sort().join() ===
          Object.keys(registry[n.type]).sort().join(),
    ),
);
export const flatten = (nodes: Block[]): Block[] =>
  nodes.flatMap((n) => [n, ...flatten(n.children)]);
export const schema = z
  .array(
    z.strictObject({
      path: z.string().regex(/^\/(?:[a-z0-9-]{1,60})?$/),
      nodes: z.array(block).max(300),
    }),
  )
  .min(1)
  .max(20)
  .refine((p) => {
    const all = p.flatMap((x) => flatten(x.nodes));
    return (
      p[0].path === "/" &&
      new Set(p.map((x) => x.path)).size === p.length &&
      all.length <= 500 &&
      new Set(all.map((n) => n.id)).size === all.length
    );
  });
export type Site = z.infer<typeof schema>;
export type Project = {
  id: string;
  name: string;
  slug: string;
  revision: number;
  version: number;
  published_at: string | null;
  updated_at: string;
  pages: Site;
};
export function make(
  type: Kind,
  fields: Block["props"] = {},
  desktop: Style = {},
  children: Block[] = [],
  name: string = type,
): Block {
  return {
    id: crypto.randomUUID(),
    name,
    type,
    props: { ...registry[type], ...fields },
    desktop: {
      ...(accepts(type)
        ? {
            gap: 20,
            padding: 40,
            paddingX: 48,
            direction: "column" as const,
            justify: "center" as const,
          }
        : {}),
      ...desktop,
    },
    mobile: {},
    tablet: {},
    children,
  };
}
export function fresh(n: Block): Block {
  return {
    ...structuredClone(n),
    id: crypto.randomUUID(),
    children: n.children.map(fresh),
  };
}
export const anchor = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
export const reserved = [
  "www",
  "app",
  "api",
  "admin",
  "assets",
  "auth",
  "mail",
  "static",
  "dashboard",
  "editor",
  "support",
  "cdn",
  "docs",
  "status",
  "localhost",
];

// Older templates store only a comma-separated list. Preserve their destinations
// when the first item is edited, even if its label subsequently changes.
export function navItems(n: Block): NavItem[] {
  return (
    n.navigation ??
    (n.props.detail || "")
      .split(",")
      .filter((v) => v.trim())
      .map((v) => {
        const name = anchor(v);
        return {
          label: v.trim(),
          href: name === "home" ? "/" : "#" + name,
          look: name === "contact" ? "Filled" : "Text",
        };
      })
  );
}
