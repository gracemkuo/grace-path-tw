#!/usr/bin/env python3
"""從 web/ + data/ + public/ 產生公開試用版 dist-public/。

用法：python3 scripts/build_public.py
公開版沒有後端、登入或真人值班，照片辨識在瀏覽器執行；差異集中在 public/public.js。
"""
import hashlib
import re
import shutil
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist-public'
SITE = 'https://gracemkuo.github.io/grace-path-tw/'


def stamp(html: str) -> str:
    """替本機 script/css 加內容版本碼，避免更新後新舊檔混用。"""
    def sub(m):
        path = DIST / m.group(2)
        if not path.exists():
            return m.group(0)
        digest = hashlib.sha1(path.read_bytes().replace(b'\r\n', b'\n')).hexdigest()[:8]
        return f'{m.group(1)}{m.group(2)}?v={digest}"'
    html, n = re.subn(r'((?:<script src|<link rel="stylesheet" href)=")([^"?]+)"', sub, html)
    assert n >= 10, n
    return html


def convert_image() -> str:
    """companions.png -> 1024px WebP（目標 <200KB）；無 Pillow 時退回 PNG。"""
    src = ROOT / 'web' / 'companions.png'
    try:
        from PIL import Image
    except ImportError:
        print('警告：找不到 Pillow，公開版沿用 companions.png（約 2.5MB）', file=sys.stderr)
        shutil.copy(src, DIST / 'companions.png')
        return 'companions.png'
    im = Image.open(src)
    im.thumbnail((1024, 1024))
    out = DIST / 'companions.webp'
    im.save(out, quality=82, method=6)
    print(f'companions.webp {out.stat().st_size // 1024} KB')
    return 'companions.webp'


def main() -> None:
    if DIST.exists():
        shutil.rmtree(DIST)
    (DIST / 'data').mkdir(parents=True)

    shutil.copytree(ROOT / 'vendor' / 'ocr', DIST / 'ocr')
    shutil.copy(ROOT / 'public' / 'reading.webp', DIST / 'reading.webp')
    image = convert_image()
    for f in sorted((ROOT / 'web').iterdir()):
        if f.name in ('index.html', 'companions.png'):
            continue
        text = f.read_text('utf8')
        if f.name == 'story.js':
            text = text.replace('companions.png', image)
        if f.name == 'app.js':
            text = text.replace("online=location.protocol==='http:'", "online=false")
            # 理念頁只出現在公開版選單
            text = text.replace("human:'找真人'}", "human:'找真人',about:'理念'}")
            text = text.replace('track,audit:monitor})', 'track,audit:monitor,about})')
        (DIST / f.name).write_text(text, 'utf8', newline='\n')
    for f in sorted((ROOT / 'data').glob('*.js')):
        shutil.copy(f, DIST / 'data' / f.name)
    for f in sorted((ROOT / 'public').glob('*.js')):
        shutil.copy(f, DIST / f.name)

    html = (ROOT / 'web' / 'index.html').read_text('utf8')
    html = html.replace('../data/', 'data/')
    meta = (
        '<meta name="description" content="說出你遇到的困難，陪你找到可以問的福利和下一步。公開試用版。">'
        # Google Search Console 擁有權驗證，驗證後也要保留
        '<meta name="google-site-verification" content="XCNuWU7SvyQWe6gZVBYES4Uv4ZBI5cRj9qU6HQ8Rt5Q">'
        '<meta property="og:title" content="恩典有路｜福利申請陪伴（試用版）">'
        '<meta property="og:description" content="說出你遇到的困難，陪你找到可以問的福利和下一步。">'
        '<meta property="og:type" content="website">'
        f'<meta property="og:url" content="{SITE}">'
        f'<meta property="og:image" content="{SITE}{image}">'
    )
    assert html.count('</title>') == 1
    html = html.replace('</title>', '</title>' + meta)
    trial = '<div class="trial">試用版，以受理單位為準。急需幫忙撥 <a href="tel:1957">1957</a></div>'
    assert html.count('<body>') == 1
    html = html.replace('<body>', '<body>' + trial)
    html = re.sub(r'<a href="#desk"[^>]*>顧問工作台 ↗</a>\s*', '', html)
    html = html.replace('<script src="story.js"></script>',
                        '<script src="about.js"></script><script src="story.js"></script>')
    html = html.replace('<script src="app.js"></script>',
                        '<script src="app.js"></script><script src="public.js"></script><script src="stats.js"></script>')
    html = stamp(html)
    (DIST / 'index.html').write_text(html, 'utf8', newline='\n')
    (DIST / '.nojekyll').write_text('', 'utf8')
    total = sum(p.stat().st_size for p in DIST.rglob('*') if p.is_file())
    print(f'dist-public 完成，共 {total // 1024} KB')


if __name__ == '__main__':
    main()
