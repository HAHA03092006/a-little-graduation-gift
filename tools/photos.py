"""Tạo các bản WebP không kèm siêu dữ liệu. Ảnh gốc chỉ được mở để đọc.

Cài đặt: python -m pip install pillow pillow-heif
Chạy: python tools/photos.py --source .. --out ../private-garden
Mọi ảnh và tệp chỉ mục đều phải nằm ngoài thư mục mã nguồn.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from io import BytesIO
import json
from pathlib import Path
import re
import sys
import time

from PIL import Image, ImageCms, ImageDraw, ImageFont, ImageOps
import pillow_heif

pillow_heif.register_heif_opener(decode_threads=1)
PROJECT = Path(__file__).resolve().parents[1]
SRGB = ImageCms.createProfile("sRGB")


def web_version(file, dest, size, quality, force=False):
    target = dest / f"{file.stem}.webp"
    with Image.open(file) as pic:
        orientation = pic.getexif().get(274, 1)  # HEIF được pillow-heif tự xoay
        w, h = pic.size
        if orientation in (5, 6, 7, 8):
            w, h = h, w
        info = dict(id=file.stem, width=w, height=h, ext=file.suffix)
        if force or not target.exists() or target.stat().st_mtime_ns < file.stat().st_mtime_ns:
            icc = pic.info.get("icc_profile")
            pic.thumbnail((size, size), Image.Resampling.LANCZOS, reducing_gap=2.0)
            if orientation != 1:
                ImageOps.exif_transpose(pic, in_place=True)
            if icc:
                profile = ImageCms.ImageCmsProfile(BytesIO(icc))
                if "srgb" not in ImageCms.getProfileName(profile).lower():
                    ImageCms.profileToProfile(pic, profile, SRGB, inPlace=True)
            pic.info.clear()
            temp = target.with_suffix(".part")
            pic.save(temp, "WEBP", quality=quality, method=4)
            temp.replace(target)
    return info


def contact_sheet(records, out):
    try:
        font = ImageFont.truetype("arialbd.ttf", 20)
    except OSError:
        font = ImageFont.load_default(size=20)
    index = (len(records) - 1) // 20
    page = Image.new("RGB", (1500, 1180), "#faf9f5")
    draw = ImageDraw.Draw(page)
    for n, rec in enumerate(records[index * 20:]):
        x, y = n % 5 * 300, n // 5 * 295
        with Image.open(out / "thumb" / (rec["id"] + ".webp")) as im:
            im.thumbnail((296, 260), Image.Resampling.LANCZOS)
            page.paste(im, (x + (300 - im.width)//2, y + (262-im.height)//2))
        draw.text((x+150, y+277), rec["id"], fill="#172735", anchor="mm", font=font)
    page.save(out / f"sheet{index+1}.jpg", quality=93, subsampling=0)
    print(f"sheet{index+1}.jpg", flush=True)


def verify(photo, out, subdir, limit):
    path = out / subdir / (photo['id'] + '.webp')
    with Image.open(path) as img:
        if img.format != "WEBP" or img.getexif() or any(img.info.get(k) for k in ("icc_profile", "xmp", "exif")):
            raise ValueError(f"Metadata: {path}")
        w, h = photo["width"], photo["height"]
        if max(img.size) != min(limit, max(w, h)) or abs(img.width * h - img.height * w) > max(w, h):
            raise ValueError(f"Invalid aspect ratio: {path}")
        img.load()
    return path.stat().st_size


def main():
    for stream in (sys.stdout, sys.stderr):
        if hasattr(stream, "reconfigure"):
            stream.reconfigure(encoding="utf-8")
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--source", type=Path, default=PROJECT.parent)
    parser.add_argument("--out", type=Path, default=PROJECT.parent / "private-garden")
    parser.add_argument("--jobs", type=int, default=2)
    parser.add_argument("--force", action="store_true", help="Tạo lại cả những ảnh không đổi.")
    args = parser.parse_args()
    out = args.out.resolve()
    if out.is_relative_to(PROJECT):
        parser.error("Thư mục ảnh không được nằm trong kho mã nguồn.")
    files = sorted(
        (f for f in args.source.iterdir() if f.is_file() and re.fullmatch(r"[GT][1-9]\d*\.(?i:png|heic|jpeg|jpg|webp)", f.name)),
        key=lambda f: (f.stem[0], int(f.stem[1:])),
    )
    if not files or len(set(f.stem for f in files)) != len(files):
        parser.error("Không tìm được ảnh hoặc có hai tệp trùng mã ảnh.")
    print(f"Originals: {len(files)} files, {sum(f.stat().st_size for f in files):,} bytes", flush=True)
    start = time.monotonic()
    with ThreadPoolExecutor(max_workers=args.jobs) as pool:
        for subdir, size, quality in (("thumb", 520, 82), ("full", 2560, 92)):
            dest = out / subdir
            dest.mkdir(parents=True, exist_ok=True)
            records = []
            for entry in pool.map(lambda f: web_version(f, dest, size, quality, args.force), files):
                records.append(entry)
                if len(records) % 10 == 0:
                    print(subdir, len(records), round(time.monotonic() - start, 1), flush=True)
                if subdir == "thumb" and (len(records) % 20 == 0 or len(records) == len(files)):
                    contact_sheet(records, out)
            if subdir == "thumb":
                (out / "images.json").write_text(json.dumps(records, indent=2), encoding="utf-8")
            total = sum(pool.map(lambda rec: verify(rec, out, subdir, size), records))
            print(f"Verified {len(records)} {subdir} files, {total:,} bytes, no EXIF/XMP/ICC", flush=True)


if __name__ == "__main__":
    main()
