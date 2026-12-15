import { anchor, Block, Style, navItems, destination } from "@/lib/model";
import { ArrowUpRight } from "lucide-react";
import { CSSProperties, ReactNode } from "react";
type Options = { base?: string; edit?: (node: Block) => ReactNode };
export function SiteView({
  nodes,
  base = "",
  edit,
}: { nodes: Block[] } & Options) {
  return (
    <div className="website">
      {nodes.map((n) =>
        edit ? edit(n) : <Element key={n.id} n={n} base={base} />,
      )}
    </div>
  );
}
export function widthStyle(n: Block) {
  const sizes: Record<string, string> = {};
  for (const name of ["desktop", "tablet", "mobile"] as const) {
    const width = n[name].width;
    sizes["--size-" + name] = !width
      ? "initial"
      : width === "auto"
        ? "auto"
        : width.value + width.unit;
  }
  return sizes as CSSProperties;
}
function properties(s: Style, prefix: string) {
  const out: Record<string, string | number> = {};
  for (const [key, value] of Object.entries(s)) {
    if (key === "width") continue;
    const unit =
      typeof value === "number" && key !== "fontWeight" && key !== "overlay";
    out["--" + prefix + key] = unit
      ? "calc(" + value + " * var(--u))"
      : key === "overlay"
        ? Number(value) / 100
        : key === "hidden"
          ? value
            ? "none"
            : "block"
          : value === "Inter"
            ? "Inter Variable"
            : String(value);
  }
  return out;
}
export function Element({
  n,
  base = "",
  edit,
  inline,
}: { n: Block; inline?: ReactNode } & Options) {
  const { type, props: p } = n;
  const content = inline ?? p.text;
  const link = (url?: string) =>
    !url || !destination.safeParse(url).success
      ? undefined
      : url.startsWith("/")
        ? base + url
        : url;
  const event = n.events;
  const target = event?.newTab ? "_blank" : undefined;
  const effect = edit ? undefined : event?.hover;
  const overlay = type !== "Navbar" && type !== "Button" && link(event?.href);
  const children = n.children.map((child) =>
    edit ? edit(child) : <Element key={child.id} n={child} base={base} />,
  );
  const render = () => {
    switch (type) {
      case "Navbar":
        return (
          <nav>
            <a
              href={link(event?.href ?? "/")}
              target={target}
              rel="noopener noreferrer"
              className="wordmark"
            >
              <svg viewBox="0 0 32 32" fill="currentColor">
                <path d="M1 30V12L9 4v26zm11 0V10l8-8v28zm11 0V12l8-8v26z" />
              </svg>
              {content}
            </a>
            <div>
              {navItems(n).map((item, i) => (
                <a
                  key={i}
                  data-menu-index={i}
                  data-look={item.look}
                  data-effect={edit ? undefined : item.hover}
                  href={link(item.href)}
                  target={item.newTab ? "_blank" : undefined}
                  rel="noopener noreferrer"
                >
                  {item.label}
                  {item.look !== "Text" && <ArrowUpRight />}
                </a>
              ))}
            </div>
          </nav>
        );
      case "Image":
        return (
          <figure>
            <img src={p.image} alt={p.text} loading="lazy" />
            <figcaption>{content}</figcaption>
          </figure>
        );
      case "Heading":
        return <h2>{content}</h2>;
      case "Paragraph":
        return <p>{content}</p>;
      case "Button":
        return (
          <a
            className="cta"
            data-effect={effect}
            target={target}
            href={link(p.href)}
            rel="noopener noreferrer"
          >
            {content}
            <ArrowUpRight />
          </a>
        );
      case "Footer":
        return <footer>{content}</footer>;
      case "FAQ":
        return (
          <details>
            <summary>{content}</summary>
            {p.detail}
          </details>
        );
      case "Contact Form":
        return (
          <form action={"mailto:" + p.email} method="post" encType="text/plain">
            <h2>{content}</h2>
            <input
              name="email"
              type="email"
              aria-label="Your email"
              placeholder="Your email"
              required
            />
            <textarea
              name="message"
              aria-label="Message"
              placeholder="Message"
              required
            />
            <button>Open email app</button>
          </form>
        );
      case "Feature Cards":
        return (
          <section>
            <h2>{content}</h2>
            <div className="features">
              {p.detail?.split("|").map((t, i) => (
                <article key={i}>{t}</article>
              ))}
            </div>
          </section>
        );
      case "Testimonials":
        return (
          <blockquote>
            “{content}”<cite>{p.detail}</cite>
          </blockquote>
        );
      case "Pricing":
        return (
          <article>
            <h2>{content}</h2>
            {p.detail}
          </article>
        );
      case "Container":
      case "Grid":
      case "Section":
      case "Hero":
        return (
          <section className="layout">
            {type === "Hero" && (
              <>
                <img
                  className="backdrop"
                  src={p.image}
                  alt=""
                  fetchPriority="high"
                />
                <div className="tint" />
              </>
            )}
            {children}
          </section>
        );
    }
  };
  const defaults: Style =
    type === "Button"
      ? {
          background: "#171717",
          color: "#ffffff",
          padding: 17,
          paddingX: 26,
          borderRadius: 8,
          fontSize: 18,
        }
      : type === "Navbar"
        ? { padding: 26, paddingX: 72 }
        : type === "Heading"
          ? { fontSize: 48 }
          : type === "Paragraph"
            ? { fontSize: 22 }
            : [
                  "Footer",
                  "Contact Form",
                  "Pricing",
                  "Testimonials",
                  "FAQ",
                  "Feature Cards",
                ].includes(type)
              ? { padding: 42, paddingX: 58 }
              : {};
  return (
    <div
      data-kind={type}
      id={anchor(n.name)}
      className={edit ? "node" : "node sized"}
      data-effect={type === "Button" ? undefined : effect}
      style={
        {
          ...properties({ ...defaults, ...n.desktop }, "d"),
          ...properties(n.tablet, "t"),
          ...properties(n.mobile, "m"),
          ...(!edit && widthStyle(n)),
        } as CSSProperties
      }
    >
      {render()}
      {overlay && !edit && (
        <a
          aria-label={p.text || n.name || "Open link"}
          href={overlay}
          className="blockLink"
          target={target}
          rel="noopener noreferrer"
        />
      )}
    </div>
  );
}
