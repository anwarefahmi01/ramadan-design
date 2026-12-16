#!/usr/bin/env python3
"""إضافة/تحديث منتج رمضانيات ديزاين في data/products.json بطريقة Git-based آمنة.

الاستعمال:
  python3 tools/add_product.py tools/product-manifest.example.json --dry-run
  python3 tools/add_product.py path/to/manifest.json

القواعد:
- upsert حسب id/slug بلا تكرار (idempotent).
- الأسعار تبقى null إن لم تُعطَ أسعار فهمي، ولا تُمسح أسعار موجودة بقيم null.
- صور المعاينة فقط تُنسخ/تُحسَّن إلى assets/img؛ أي PDF أصلي يُرفض نهائيًا.
- لا نشر ولا commit تلقائي هنا: السكربت يطبع ملخص التغييرات الجاهزة للحفظ في Git.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import shutil
import sys
from copy import deepcopy
from pathlib import Path

IMAGE_EXTS = {".webp", ".png", ".jpg", ".jpeg", ".avif"}
SLUG_RE = re.compile(r"^[a-z0-9]+(?:-[a-z0-9]+)*$")


def fail(msg: str) -> None:
    raise SystemExit(f"خطأ: {msg}")


def is_pdf(path: Path) -> bool:
    if path.suffix.lower() == ".pdf":
        return True
    try:
        with path.open("rb") as fh:
            return fh.read(5) == b"%PDF-"
    except OSError:
        return False


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(1024 * 256), b""):
            h.update(chunk)
    return h.hexdigest()


def require_text(obj: dict, key: str, where: str) -> str:
    value = obj.get(key)
    if not isinstance(value, str) or not value.strip():
        fail(f"الحقل {where}.{key} مطلوب ونصي")
    return value.strip()


def validate_price(value, where: str):
    if value is None:
        return None
    if isinstance(value, bool) or not isinstance(value, (int, float)) or value < 0:
        fail(f"السعر {where} لازم يكون null أو رقمًا غير سالب")
    return value


def merge_variant(existing: dict, incoming: dict, where: str) -> dict:
    out = deepcopy(existing or {})
    for key, value in (incoming or {}).items():
        if key == "price":
            value = validate_price(value, where)
            if value is None and out.get("price") is not None:
                continue  # لا نمسح سعر فهمي موجودًا بقيمة فارغة
        out[key] = value
    out.setdefault("available", True)
    out.setdefault("price", None)
    return out


def optimize_or_copy(src: Path, dest: Path, dry_run: bool) -> str:
    """ينسخ صورة معاينة، ويحوّلها إلى WebP مصغّرة إن توفر Pillow."""
    if dry_run:
        return "dry-run"
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        from PIL import Image  # type: ignore

        with Image.open(src) as im:
            im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
            im.thumbnail((1200, 1600))
            tmp = dest.with_suffix(dest.suffix + ".tmp")
            im.save(tmp, "WEBP", quality=82, method=6)
        if dest.exists() and sha256(dest) == sha256(tmp):
            tmp.unlink()
            return "unchanged"
        tmp.replace(dest)
        return "optimized"
    except Exception:
        if dest.exists() and sha256(dest) == sha256(src):
            return "unchanged"
        shutil.copy2(src, dest)
        return "copied"


def main() -> int:
    parser = argparse.ArgumentParser(description="إضافة منتج إلى متجر رمضانيات ديزاين (Git-based)")
    parser.add_argument("manifest", help="مسار ملف مانيفست المنتج JSON")
    parser.add_argument("--project-root", default=str(Path(__file__).resolve().parents[1]),
                        help="جذر مشروع المتجر (افتراضيًا مجلد tools/..)")
    parser.add_argument("--dry-run", action="store_true", help="تحقق واعرض الملخص بلا كتابة")
    parser.add_argument("--allow-incomplete-production", action="store_true",
                        help="اسمح بمانيفست لم تكتمل دورة إنتاجه بعد (للتجربة فقط)")
    args = parser.parse_args()

    root = Path(args.project_root).expanduser().resolve()
    manifest_path = Path(args.manifest).expanduser()
    if not manifest_path.is_absolute():
        manifest_path = (Path.cwd() / manifest_path).resolve()
    if not manifest_path.is_file():
        fail(f"المانيفست غير موجود: {manifest_path}")
    if is_pdf(manifest_path):
        fail("المانيفست لا يمكن أن يكون PDF")

    try:
        manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        fail(f"المانيفست JSON غير صالح: {exc}")
    if not isinstance(manifest, dict):
        fail("المانيفست لازم يكون كائن JSON")

    product_in = manifest.get("product", manifest)
    if not isinstance(product_in, dict):
        fail("حقل product لازم يكون كائنًا")

    slug = require_text(product_in, "slug", "product") if product_in.get("slug") else require_text(product_in, "id", "product")
    product_id = str(product_in.get("id") or slug).strip()
    if not SLUG_RE.match(slug) or not SLUG_RE.match(product_id):
        fail("id/slug لازم يكونا بحروف لاتينية صغيرة وأرقام وشرطات فقط")
    name = require_text(product_in, "name", "product")
    category_id = require_text(product_in, "category", "product")
    pieces = product_in.get("pieces")
    if isinstance(pieces, bool) or not isinstance(pieces, int) or pieces < 1:
        fail("product.pieces لازم يكون عددًا صحيحًا موجبًا")
    for key in ("niche", "use", "description"):
        require_text(product_in, key, "product")
    contents = product_in.get("contents")
    if not isinstance(contents, list) or not contents or not all(isinstance(x, str) and x.strip() for x in contents):
        fail("product.contents لازم تكون قائمة نصوص غير فارغة")

    production = manifest.get("production") or product_in.get("production") or {}
    stages = ["selected", "designed", "videoReady", "published"]
    incomplete = [s for s in stages if production.get(s) is not True]
    if incomplete and not args.allow_incomplete_production:
        fail("دورة الإنتاج غير مكتملة في المانيفست: " + ", ".join(incomplete) +
             " (اختيار، تصميم، فيديو، نشر). للتجربة فقط استعمل --allow-incomplete-production")
    if production.get("published") and not str(production.get("tiktokUrl") or "").startswith("https://www.tiktok.com/"):
        fail("production.tiktokUrl مطلوب برابط تيك توك عند اكتمال النشر")

    catalog_path = root / "data" / "products.json"
    if not catalog_path.is_file():
        fail(f"ملف المنتجات غير موجود: {catalog_path}")
    catalog = json.loads(catalog_path.read_text(encoding="utf-8"))
    categories = catalog.setdefault("categories", [])
    products = catalog.setdefault("products", [])

    category_in = manifest.get("category")
    category_action = "unchanged"
    if category_in:
        if not isinstance(category_in, dict) or category_in.get("id") != category_id:
            fail("category.id في المانيفست لازم يطابق product.category")
        for key in ("name", "story", "image"):
            require_text(category_in, key, "category")
        existing_cat = next((c for c in categories if c.get("id") == category_id), None)
        if existing_cat:
            if existing_cat != category_in:
                existing_cat.update(category_in)
                category_action = "updated"
        else:
            categories.append(deepcopy(category_in))
            category_action = "added"
    elif not any(c.get("id") == category_id for c in categories):
        fail(f"التصنيف {category_id} غير موجود، أضفه في manifest.category")

    # صور المعاينة فقط
    images_in = product_in.get("images") or manifest.get("previewImages") or []
    if not isinstance(images_in, list) or not images_in:
        fail("لازم صورة معاينة واحدة على الأقل في product.images")
    images_out, image_actions = [], []
    for idx, image in enumerate(images_in):
        if isinstance(image, str):
            image = {"source": image}
        if not isinstance(image, dict):
            fail(f"product.images[{idx}] لازم يكون كائنًا أو مسارًا")
        source_raw = image.get("source") or image.get("src")
        if not source_raw:
            fail(f"product.images[{idx}].source مطلوب")
        source = Path(str(source_raw)).expanduser()
        if not source.is_absolute():
            # جرّب نسبة إلى المانيفست ثم إلى جذر المشروع
            candidates = [(manifest_path.parent / source).resolve(), (root / source).resolve()]
            source = next((c for c in candidates if c.is_file()), candidates[0])
        if not source.is_file():
            fail(f"صورة المعاينة غير موجودة: {source}")
        if is_pdf(source):
            fail(f"مرفوض: {source.name} ملف PDF. ملفات PDF الأصلية لا تدخل المشروع/المستودع العام أبدًا")
        if source.suffix.lower() not in IMAGE_EXTS:
            fail(f"صيغة صورة غير مدعومة: {source.name}")
        role = str(image.get("role") or ("main" if idx == 0 else f"detail-{idx}")).strip()
        if not SLUG_RE.match(role):
            fail(f"دور الصورة غير صالح: {role}")
        dest_rel = Path("assets/img") / f"{slug}-{role}.webp"
        action = optimize_or_copy(source, root / dest_rel, args.dry_run)
        image_actions.append(f"{dest_rel}: {action}")
        images_out.append({
            "src": dest_rel.as_posix(),
            "label": str(image.get("label") or role),
            "alt": str(image.get("alt") or name),
        })

    existing = next((p for p in products if p.get("id") == product_id or p.get("slug") == slug), None)
    product = deepcopy(existing) if existing else {}
    product.update({
        "id": product_id,
        "slug": slug,
        "name": name,
        "category": category_id,
        "niche": product_in["niche"].strip(),
        "pieces": pieces,
        "badge": str(product_in.get("badge") or ""),
        "use": product_in["use"].strip(),
        "description": product_in["description"].strip(),
        "contents": [x.strip() for x in contents],
        "images": images_out,
        "active": bool(product_in.get("active", True)),
        "featured": bool(product_in.get("featured", False)),
        "digital": merge_variant(product.get("digital", {}), product_in.get("digital") or {}, "digital.price"),
        "printed": merge_variant(product.get("printed", {}), product_in.get("printed") or {}, "printed.price"),
    })
    if production:
        product["production"] = {
            "selected": bool(production.get("selected")),
            "designed": bool(production.get("designed")),
            "videoReady": bool(production.get("videoReady")),
            "published": bool(production.get("published")),
            "tiktokUrl": str(production.get("tiktokUrl") or ""),
        }

    if existing:
        idx = products.index(existing)
        action = "unchanged" if products[idx] == product else "updated"
        products[idx] = product
    else:
        products.append(product)
        action = "added"

    before = catalog_path.read_text(encoding="utf-8")
    after = json.dumps(catalog, ensure_ascii=False, indent=2) + "\n"
    catalog_changed = before != after
    if catalog_changed and not args.dry_run:
        tmp = catalog_path.with_suffix(".json.tmp")
        tmp.write_text(after, encoding="utf-8")
        tmp.replace(catalog_path)

    print(f"المنتج: {name} ({slug}) — {action}")
    print(f"التصنيف: {category_id} — {category_action}")
    print("صور المعاينة:")
    for line in image_actions:
        print(f"  - {line}")
    print(f"الأسعار: رقمي={product['digital'].get('price')} · مطبوع={product['printed'].get('price')} (null تعني تُعلن لاحقًا)")
    print(f"data/products.json: {'سيتغير' if catalog_changed else 'بلا تغيير'}"
          + (" (dry-run، لم يُكتب شيء)" if args.dry_run else ""))
    if not args.dry_run and (catalog_changed or any("unchanged" not in x for x in image_actions)):
        print("جاهز للحفظ في Git ثم النشر على GitHub Pages، مثلًا:")
        print("  git add data/products.json assets/img")
        print(f"  git commit -m \"Add {slug} to Ramadan Design store\"")
        print("  git push")
    return 0


if __name__ == "__main__":
    sys.exit(main())
