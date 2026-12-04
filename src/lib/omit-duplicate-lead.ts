/**
 * Ẩn đoạn nội dung trùng với phần lead (summary/excerpt) trên trang chi tiết.
 *
 * Nhiều collection không có field summary riêng (article, event): FE lấy
 * đoạn đầu của content/description làm tóm tắt, rồi render tóm tắt + toàn
 * bộ content — đoạn mở bị lặp. Resource/solution thì có summary riêng
 * nhưng nội dung seed thường bắt đầu bằng đúng câu đó.
 *
 * Giữ lead, bỏ đoạn đầu của content (hoặc block rich-text đầu tiên) khi
 * hai phía trùng hoặc một phía là tiền tố của phía kia sau khi chuẩn hoá.
 * Không sửa dữ liệu Strapi.
 */
import type { Block } from "@/lib/blocks";

const PARA_SPLIT = /\n\s*\n/;

/** Độ dài tối thiểu khi so khớp kiểu tiền tố — tránh "A" khớp "A long…". */
const MIN_PREFIX_LENGTH = 24;

export function normalizeComparableText(text: string): string {
  return text
    .replace(/^#+\s*/, "")
    .replace(/[*_~`]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase();
}

export function firstRichTextParagraph(text: string | null | undefined): string {
  if (!text) return "";
  return text.split(PARA_SPLIT)[0]?.trim() ?? "";
}

export function isDuplicateLead(lead: string, firstBlock: string): boolean {
  const a = normalizeComparableText(lead);
  const b = normalizeComparableText(firstBlock);
  if (!a || !b) return false;
  if (a === b) return true;
  if (a.length >= MIN_PREFIX_LENGTH && b.startsWith(a)) return true;
  if (b.length >= MIN_PREFIX_LENGTH && a.startsWith(b)) return true;
  return false;
}

/** Trả về content đã bỏ đoạn đầu nếu đoạn đó trùng lead; rỗng nếu không còn gì. */
export function omitDuplicateLead(
  content: string | null | undefined,
  lead: string | null | undefined,
): string {
  const body = content ?? "";
  const leadText = (lead ?? "").trim();
  if (!leadText) return body;
  if (!body.trim()) return "";
  const paras = body.split(PARA_SPLIT);
  const first = paras[0]?.trim() ?? "";
  if (!first || !isDuplicateLead(leadText, first)) return body;
  return paras.slice(1).join("\n\n").trim();
}

/** Bỏ đoạn đầu của block rich-text đầu tiên nếu trùng lead (trang solution). */
export function omitDuplicateLeadFromBlocks(
  blocks: Block[],
  lead: string | null | undefined,
): Block[] {
  if (!lead?.trim()) return blocks;
  const idx = blocks.findIndex((b) => b.type === "rich-text" && b.text?.trim());
  if (idx < 0) return blocks;
  const block = blocks[idx];
  if (block.type !== "rich-text") return blocks;
  const next = omitDuplicateLead(block.text, lead);
  if (next === block.text) return blocks;
  if (!next) return [...blocks.slice(0, idx), ...blocks.slice(idx + 1)];
  return [...blocks.slice(0, idx), { ...block, text: next }, ...blocks.slice(idx + 1)];
}
