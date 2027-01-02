#!/usr/bin/env python3
"""Builds a single offline HTML file from src/, vendor/ and songs/. Standard library only.

  python3 build.py                      -> dist/index.html (only the free songs from songs/)
  python3 build.py --extra private/songs -> dist/index-private.html (plus your own .abc files)
"""
import argparse, base64, json, os, pathlib, re, webbrowser

ROOT = pathlib.Path(__file__).resolve().parent
NAME = "OcFlow"  # app name, change it here
ORDER = ["i18n.js", "icons.js", "abc.js", "app.js", "library.js", "editor.js", "folder.js", "record.js", "theme.js", "ui.js", "pdf.js", "pitch.js", "tuner.js", "measure.js", "cal.js", "wait.js", "ornament.js", "main.js"]


def read(*parts):
    return ROOT.joinpath(*parts).read_text(encoding="utf-8")


def song_text(path):
    """UTF-8, with or without a mark in front (some Windows editors put one); old collections are Windows-1252, as in the app."""
    data = path.read_bytes()
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = data.decode("cp1252", errors="replace")
    return text.replace("\r\n", "\n").replace("\r", "\n")


def data_uri(mime, *parts):
    return f"data:{mime};base64," + base64.b64encode(ROOT.joinpath(*parts).read_bytes()).decode()


def build(extra=None, out=None, songs_dir=None):
    files = sorted(pathlib.Path(songs_dir or ROOT / "songs").glob("*.abc"))
    if extra:
        own = sorted(pathlib.Path(extra).glob("*.abc"))
        if not own:
            raise SystemExit(f"No .abc files found in {extra}.")
        files += own
    if not files:
        raise SystemExit("No .abc files found: the app needs at least one song in songs/.")
    songs = [song_text(f) for f in files]
    # escape "<" so that song texts cannot end the script block or open a comment in it
    data = json.dumps(songs, ensure_ascii=False).replace("<", "\\u003c")
    html = read("src", "index.html")
    for marker in ("/*STYLE*/", "/*VENDOR*/", "/*SONGS*/", "/*APP*/", "{{SOURCE}}", "{{LICENSE}}", "{{ABCJS_LICENSE}}", "{{ART}}", "{{LOGO}}"):
        if html.count(marker) != 1:
            raise SystemExit(f"src/index.html must contain {marker} exactly once (found {html.count(marker)}).")
    fav_file = pathlib.Path(extra) / "favorites.txt" if extra else None
    favs = fav_file.read_text(encoding="utf-8-sig").split("\n") if fav_file and fav_file.exists() else []
    data_favs = json.dumps([f.strip() for f in favs if f.strip()], ensure_ascii=False).replace("<", "\\u003c")
    fill = {
        "/*STYLE*/": read("src", "style.css"),
        "/*VENDOR*/": read("vendor", "abcjs-basic-min.js"),
        "/*SONGS*/": "const BUILTIN=" + data + ";const DEFAULT_FAVS=" + data_favs + ";",
        "/*APP*/": "\n".join(read("src", "js", n) for n in ORDER),
        "{{NAME}}": NAME,
        "{{VERSION}}": read("VERSION").strip(),
        "{{ART}}": data_uri("image/webp", "src", "art.webp"),
        "{{LOGO}}": data_uri("image/svg+xml", "docs", "logo.svg"),
    }
    # AGPL section 13: offer the source code. GitHub Actions sets GITHUB_REPOSITORY ("owner/name").
    repo = os.environ.get("GITHUB_REPOSITORY")
    source = f'<p><a href="https://github.com/{repo}" target="_blank" rel="noopener">Source code</a></p>' if repo else ""
    fill["{{SOURCE}}"] = source
    # Licenses travel with every copy of the single file
    for marker, path in [("{{LICENSE}}", ("LICENSE",)), ("{{ABCJS_LICENSE}}", ("vendor", "abcjs-LICENSE.md"))]:
        text = read(*path).split("**This text")[0].strip()
        fill[marker] = text.replace("&", "&amp;").replace("<", "&lt;")
    # all at once: what looks like a marker inside a song stays text
    html = re.sub("|".join(map(re.escape, fill)), lambda m: fill[m[0]], html)
    out = pathlib.Path(out or ROOT / "dist" / ("index-private.html" if extra else "index.html"))
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print(f"{out}: {len(songs)} song files, {out.stat().st_size // 1024} KB")
    return out


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--extra", help="folder with additional .abc files")
    ap.add_argument("--out", help="output file")
    ap.add_argument("--open", action="store_true", help="open the result in the browser")
    a = ap.parse_args()
    out = build(a.extra, a.out)
    if a.open:
        webbrowser.open(out.resolve().as_uri())
