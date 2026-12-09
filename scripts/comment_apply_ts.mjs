#!/usr/bin/env node
// Thu gọn comment TS/TSX (block // và JSDoc) còn 1 dòng. node scripts/comment_apply_ts.mjs [--root src]
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DECL =
  /^(export\s+)?(async\s+)?(function\s+\w+|const\s+\w+\s*=|type\s+\w+|interface\s+\w+|class\s+\w+|enum\s+\w+)/;

const SKIP_DIRS = new Set([
  "node_modules",
  ".next",
  "e2e",
  "dist",
  "build",
]);

function walk(dir, out = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(ent.name)) continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx|js|jsx|mjs)$/.test(ent.name)) out.push(p);
  }
  return out;
}

function shrinkBlockComment(lines, start, end) {
  const joined = lines
    .slice(start, end)
    .map((l) => l.replace(/^\s*\/\/\s?/, "").trim())
    .filter(Boolean)
    .join(" ");
  const indent = (lines[start].match(/^\s*/) || [""])[0];
  return `${indent}// ${joined.slice(0, 240)}\n`;
}

function shrinkJsDoc(text) {
  return text.replace(/\/\*\*[\s\S]*?\*\//g, (block) => {
    const inner = block
      .replace(/^\/\*\*\s?/, "")
      .replace(/\s?\*\/$/, "")
      .split("\n")
      .map((l) => l.replace(/^\s*\*?\s?/, "").trim())
      .filter(Boolean);
    if (inner.length <= 1) return block;
    const first = inner[0];
    const indent = (block.match(/^\s*/) || [""])[0];
    return `${indent}/** ${first} */\n`;
  });
}

function processFile(filePath) {
  let text = fs.readFileSync(filePath, "utf8");
  const orig = text;
  text = shrinkJsDoc(text);
  text = text
    .split("\n")
    .filter((line) => !/^\s*\/\/\s*---.+---\s*$/.test(line))
    .join("\n");

  const lines = text.split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.trim().startsWith("//")) {
      const start = i;
      while (i < lines.length && lines[i].trim().startsWith("//")) i++;
      let j = i;
      while (j < lines.length && lines[j].trim() === "") j++;
      const beforeDecl = j < lines.length && DECL.test(lines[j].trim());
      if (i - start > 1 && beforeDecl) {
        out.push(shrinkBlockComment(lines, start, i).trimEnd());
      } else {
        for (let k = start; k < i; k++) out.push(lines[k]);
      }
      continue;
    }
    out.push(line);
    i++;
  }
  text = out.join("\n");
  if (text.endsWith("\n") === false && orig.endsWith("\n")) text += "\n";
  if (text !== orig) fs.writeFileSync(filePath, text, "utf8");
  return text !== orig;
}

const rootArg = process.argv.indexOf("--root");
const root =
  rootArg >= 0 ? path.join(REPO, process.argv[rootArg + 1]) : path.join(REPO, "src");

const files = walk(root);
let changed = 0;
for (const f of files) {
  if (processFile(f)) changed++;
}
console.log(`comment_apply_ts: ${changed} files updated under ${path.relative(REPO, root)}`);