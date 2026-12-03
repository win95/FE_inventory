"use client";

import Link from "next/link";
import Image from "next/image";
import LeadForm from "@/components/LeadForm";
import RichText from "@/components/RichText";
import type { Block } from "@/lib/blocks";

function Section({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section>
      {title ? <h2>{title}</h2> : null}
      {children}
    </section>
  );
}

function renderBlock(block: Block, index: number) {
  switch (block.type) {
    case "hero":
      return (
        <Section key={index} title={block.title}>
          {block.eyebrow ? <p>{block.eyebrow}</p> : null}
          {block.subtitle ? <p>{block.subtitle}</p> : null}
          {block.ctaLabel && block.ctaHref ? (
            <p>
              <Link href={block.ctaHref}>{block.ctaLabel}</Link>
            </p>
          ) : null}
        </Section>
      );
    case "opportunity":
      return (
        <Section key={index} title={block.title}>
          <ul>
            {block.items.map((item) => (
              <li key={item.title}>
                <strong>{item.title}</strong>: {item.text}
              </li>
            ))}
          </ul>
        </Section>
      );
    case "solutions":
      return (
        <Section key={index} title={block.title}>
          <ul>
            {block.solutions.map((s) => (
              <li key={s.name}>
                <strong>{s.name}</strong> — {s.summary}
                {s.href ? (
                  <>
                    {" "}
                    <Link href={s.href}>→</Link>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </Section>
      );
    case "how-to-plan":
      return (
        <Section key={index} title={block.title}>
          <ol>
            {block.steps.map((step) => (
              <li key={step.title}>
                <strong>{step.title}</strong>: {step.text}
              </li>
            ))}
          </ol>
        </Section>
      );
    case "showcase":
      return (
        <Section key={index} title={block.title}>
          <ul>
            {block.items.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.title}</Link> — {item.summary}
              </li>
            ))}
          </ul>
        </Section>
      );
    case "lead-form":
      return (
        <div key={index}>
          {block.title ? <h2>{block.title}</h2> : null}
          <LeadForm source="product-block" />
        </div>
      );
    case "rich-text":
      return (
        <Section key={index}>
          <RichText text={block.text} />
        </Section>
      );
    case "media":
      // block.src đã qua cmsImageSrc ở mapStrapiBlocks (xem src/lib/strapi.ts).
      return (
        <Section key={index}>
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl">
            <Image src={block.src} alt={block.alt} fill sizes="(min-width: 1024px) 48rem, 100vw" className="object-cover" />
          </div>
          {block.caption ? <p>{block.caption}</p> : null}
        </Section>
      );
    case "stats":
      return (
        <Section key={index}>
          <ul>
            {block.items.map((item) => (
              <li key={item.label}>
                {item.label}: {item.value}
              </li>
            ))}
          </ul>
        </Section>
      );
    case "cta":
      return (
        <Section key={index} title={block.title}>
          {block.description ? <p>{block.description}</p> : null}
          <Link href={block.ctaHref}>{block.ctaLabel}</Link>
        </Section>
      );
    default:
      return null;
  }
}

export default function BlocksBare({ blocks }: { blocks: Block[] }) {
  return <>{blocks.map((block, i) => renderBlock(block, i))}</>;
}