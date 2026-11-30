/** Strapi dynamic-zone blocks — types only; UI rebuild pending Figma. */
export type Block =
  | { type: "hero"; eyebrow?: string; title: string; subtitle?: string; ctaLabel?: string; ctaHref?: string }
  | { type: "opportunity"; title: string; items: { title: string; text: string }[] }
  | { type: "solutions"; title: string; solutions: { name: string; summary: string; href?: string }[] }
  | { type: "how-to-plan"; title: string; steps: { title: string; text: string }[] }
  | { type: "showcase"; title: string; items: { title: string; summary: string; href: string }[] }
  | { type: "lead-form"; title?: string }
  | { type: "rich-text"; text: string }
  | { type: "media"; src: string; alt: string; caption?: string }
  | { type: "stats"; items: { label: string; value: string }[] }
  | { type: "cta"; title: string; description?: string; ctaLabel: string; ctaHref: string };