# Quy ước comment (FE inventory)

- Block `//` nhiều dòng trước `export function` / `const` / `type` → gộp **1 dòng**.
- JSDoc `/** … */` nhiều dòng → **1 dòng**.
- Banner `// --- … ---` bỏ.

```bash
node scripts/comment_apply_ts.mjs
node scripts/comment_apply_ts.mjs --root src
```

Python BE dùng `comment_audit.py` / `comment_apply.py` (repo BE_inventory).