# AWING Design System (Figma tokens)

## Cấu trúc

| Thư mục / file | Mô tả |
|----------------|--------|
| `colors/`, `map/`, `seed/`, `static/`, `alias/`, `components/` | Token Figma export (W3C JSON) |
| `Design system for AWING WEB.fig` | File Figma nguồn |
| `tokens/generated/*.css` | CSS tương ứng 1–1 mỗi lớp JSON |
| `tokens/semantic/awing-website.css` | Biến semantic cho 26 template DC (`--red-500`, …) |
| `tokens/awing.css` | Entry `@import` — template HTML link file này |
| `tokens/figma-to-css.json` | Map semantic → token Figma + fallback export |
| `templates/` | 26 trang preview (bundler) |

## Regenerate

```bash
cd "Design FE/Design System"

# (Tùy chọn) Cập nhật figma-to-css.json từ export DC (đọc bundler gốc nếu template đã inject DS)
python3 scripts/extract-semantic-vars.py "../AWING Website 2.0.html"

# Sinh CSS từ Figma JSON
python3 scripts/build-design-tokens.py

# Tách bundler gốc → templates/ (inject link awing.css)
python3 scripts/split-awing-bundler.py "../AWING Website 2.0.html"
```

Mở preview: `templates/index.html` trong trình duyệt.

## Next.js (R2)

Có thể `@import` trong `src/app/globals.css`:

```css
@import "../../Design FE/Design System/tokens/awing.css";
```

Hoặc chỉ subset: `semantic/awing-website.css` + `generated/map.css`.