// Ảnh cover CMS qua next/image (/_next/image, same-origin) — dùng cho
// trang tin, danh sách tin và khối Latest trên home. Không có cover thì
// hiện khối nền trung tính cùng tỉ lệ, không dùng ảnh giả.
import Image from "next/image";
import { cmsImageSrc } from "@/lib/strapi";

type Variant = "hero" | "featured" | "card";

const SIZES: Record<Variant, string> = {
  hero: "100vw",
  featured: "(min-width: 768px) 28rem, 100vw",
  card: "(min-width: 640px) 9rem, 7rem",
};

const FRAME: Record<Variant, string> = {
  hero: "relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-border bg-surface",
  featured: "relative aspect-[16/9] w-full max-w-md shrink-0 overflow-hidden rounded-xl border border-border bg-surface",
  card: "relative aspect-[16/9] w-28 shrink-0 overflow-hidden rounded-lg border border-border bg-surface sm:w-36",
};

export default function CmsCoverImage({
  src,
  alt,
  variant = "card",
  priority = false,
  className = "",
}: {
  src: string | null | undefined;
  alt: string;
  variant?: Variant;
  priority?: boolean;
  className?: string;
}) {
  const imageSrc = cmsImageSrc(src);
  const frame = `${FRAME[variant]} ${className}`.trim();
  if (!imageSrc) {
    return <div className={frame} aria-hidden="true" />;
  }
  return (
    <div className={frame}>
      <Image src={imageSrc} alt={alt} fill sizes={SIZES[variant]} className="object-cover" priority={priority} />
    </div>
  );
}
