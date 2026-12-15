// @vitest-environment jsdom
import { test, expect } from "vitest";
import { render } from "@testing-library/react";
import { schema, kinds, make, block } from "@/lib/model";
import { template, templates } from "@/lib/templates";
import { SiteView } from "@/components/Site";
import { place, editorStore } from "@/editor/store";
test("registry and templates render", () => {
  templates.forEach((_, i) => schema.parse(template(i)));
  const nodes = kinds.map((k) => block.parse(make(k)));
  const { container } = render(<SiteView nodes={nodes} />);
  expect(container.querySelectorAll("[data-kind]")).toHaveLength(kinds.length);
});
test("reject unsafe links, invalid shapes, duplicates and unknown types", () => {
  const n = make("Heading");
  for (const bad of [
    make("Button", { href: "javascript:alert(1)" }),
    { ...n, type: "Script" },
    make("Navbar", { email: "a@b.com" }),
    make("Image", { image: "//external" }),
  ])
    expect(block.safeParse(bad).success).toBe(false);
  expect(schema.safeParse([{ path: "/", nodes: [n, n] }]).success).toBe(false);
});
test("drag excludes cycles and commands round trip at 200 components", () => {
  const parent = make("Container"),
    child = make("Heading");
  const nodes = [
    parent,
    child,
    ...Array.from({ length: 198 }, () => make("Paragraph")),
  ];
  place(nodes, child.id, parent.id, "inside");
  place(nodes, parent.id, child.id, "inside");
  expect(nodes[0].children).toHaveLength(1);
  const store = editorStore([{ path: "/", nodes }]);
  const { command, ui, update } = store.getState();
  ui({ selected: child.id });
  command("copy");
  command("paste");
  command("out");
  command("delete");
  command("undo");
  command("redo");
  expect(store.getState().pages[0].nodes).toHaveLength(199);
  for (let i = 0; i < 100; i++)
    update(child.id, (n) => {
      n.props.text = String(i);
    });
  expect(store.getState().past).toHaveLength(80);
  expect(store.getState().past.at(-1)?.forward.length).toBe(1);
  command("undo");
  expect(store.getState().pages[0].nodes[0].children[0].props.text).toBe("98");
});
test("events and navbar targets are validated with responsive widths", () => {
  const n = make("Navbar");
  for (const href of [
    "javascript:open()",
    "//example.org",
    "data:text/html,hello",
    "/\\external",
  ]) {
    expect(block.safeParse({ ...n, events: { href } }).success).toBe(false);
    expect(
      block.safeParse({
        ...n,
        navigation: [{ label: "Link", look: "Text", href }],
      }).success,
    ).toBe(false);
  }
  expect(
    block.safeParse({ ...n, events: { hover: "Unregistered" } }).success,
  ).toBe(false);
  expect(
    block.safeParse({ ...n, tablet: { width: { value: 105, unit: "%" } } })
      .success,
  ).toBe(false);
  expect(
    block.safeParse({
      ...n,
      events: { href: "/projects", hover: "Lift" },
      mobile: { width: { value: 80, unit: "%" } },
    }).success,
  ).toBe(true);
});
