export const paletteNames = [
  "Cobalt",
  "Citrus",
  "Orchid",
  "Lagoon",
  "Ember",
  "Rose",
] as const;
export type Palette = (typeof paletteNames)[number];
export const palettes = {
  Cobalt: {
    deep: "#102059",
    bright: "#2849ed",
    accent: "#ccff66",
    tint: "#e9efff",
  },
  Citrus: {
    deep: "#203319",
    bright: "#c7f44b",
    accent: "#ffad52",
    tint: "#f2f7df",
  },
  Orchid: {
    deep: "#281347",
    bright: "#7436cc",
    accent: "#ffbdeb",
    tint: "#f4ecff",
  },
  Lagoon: {
    deep: "#063d40",
    bright: "#05796f",
    accent: "#8bf6cd",
    tint: "#e1f6ef",
  },
  Ember: {
    deep: "#42191b",
    bright: "#ff653a",
    accent: "#ffce61",
    tint: "#fff0dc",
  },
  Rose: {
    deep: "#500e30",
    bright: "#bd1556",
    accent: "#ffb784",
    tint: "#ffeaf0",
  },
} satisfies Record<Palette, Record<string, string>>;
