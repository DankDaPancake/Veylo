"""Export PA3 Markdown from the repository using markdown-it-py and WeasyPrint."""

import argparse
from html import escape, unescape
from pathlib import Path
import re
from urllib.parse import unquote

from markdown_it import MarkdownIt
from weasyprint import HTML

# UseCaseModel.md pairs each Mermaid source with its owner's rendered PNG.
MERMAID = re.compile(r"^```mermaid[^\n]*\n.*?^```[ \t]*$", re.MULTILINE | re.DOTALL)
RENDERED_PNG = re.compile(r"\s*\[Rendered PNG\]\(([^)]+)\)")
HEADING_RE = re.compile(r"<(h[1-6])>(.*?)</\1>", re.DOTALL)
TABLE_THEAD_RE = re.compile(r"(<!--\s*wide-table\s*-->\s*)?<table>(\s*<thead>\s*<tr>(.*?)</tr>\s*</thead>)", re.DOTALL)
TH_RE = re.compile(r"<th\b", re.IGNORECASE)
TAG_RE = re.compile(r"<[^>]+>")
IMG_SRC_RE = re.compile(r'(<img\b[^>]*\bsrc=)(["\'])([^"\']+)\2', re.IGNORECASE)

STYLE = """
@page { size: A4; margin: 16mm; }
body { color: #142b28; font: 10pt/1.45 sans-serif; }
h1, h2, h3 { break-after: avoid; }
h1 { font-size: 22pt; }
h2 { font-size: 16pt; }
table { width: 100%; border-collapse: collapse; }
thead { display: table-header-group; }
tr { break-inside: avoid; }
th, td { border: 1px solid #bbc9c5; padding: 5pt 7pt; text-align: left; overflow-wrap: break-word; vertical-align: top; }
th { background: #e8f2ef; }
code { overflow-wrap: anywhere; }
pre { white-space: pre-wrap; }
figure { margin: 8mm 0; break-inside: avoid; }
p:has(img) { break-inside: avoid; }
img { display: block; max-width: 100%; max-height: 156mm; margin: 5mm auto; }
a { color: #0a614f; }
.pagebreak { break-before: page; }
table.wide-table { font-size: 6.6pt; line-height: 1.28; table-layout: fixed; width: 100%; }
table.wide-table.cols-6 { font-size: 7.8pt; line-height: 1.32; }
table.wide-table.cols-8 { font-size: 7.5pt; line-height: 1.32; }
table.wide-table th, table.wide-table td { box-sizing: border-box; padding: 2pt 2.5pt; overflow-wrap: anywhere; word-break: break-word; vertical-align: top; }
table.wide-table code { overflow-wrap: anywhere; word-break: break-all; }
table.cols-6 th:nth-child(1), table.cols-6 td:nth-child(1) { width: 12%; }
table.cols-6 th:nth-child(2), table.cols-6 td:nth-child(2) { width: 18%; }
table.cols-6 th:nth-child(3), table.cols-6 td:nth-child(3) { width: 12%; }
table.cols-6 th:nth-child(4), table.cols-6 td:nth-child(4) { width: 11%; }
table.cols-6 th:nth-child(5), table.cols-6 td:nth-child(5) { width: 22%; }
table.cols-6 th:nth-child(6), table.cols-6 td:nth-child(6) { width: 25%; }
table.cols-8 th:nth-child(1), table.cols-8 td:nth-child(1) { width: 8%; }
table.cols-8 th:nth-child(2), table.cols-8 td:nth-child(2) { width: 36%; }
table.cols-8 th:nth-child(3), table.cols-8 td:nth-child(3) { width: 9%; }
table.cols-8 th:nth-child(4), table.cols-8 td:nth-child(4) { width: 9%; }
table.cols-8 th:nth-child(5), table.cols-8 td:nth-child(5) { width: 8.5%; }
table.cols-8 th:nth-child(6), table.cols-8 td:nth-child(6) { width: 8%; }
table.cols-8 th:nth-child(7), table.cols-8 td:nth-child(7) { width: 10.5%; }
table.cols-8 th:nth-child(8), table.cols-8 td:nth-child(8) { width: 11%; }
table.cols-10 th:nth-child(1), table.cols-10 td:nth-child(1) { width: 7%; }
table.cols-10 th:nth-child(2), table.cols-10 td:nth-child(2) { width: 7%; }
table.cols-10 th:nth-child(3), table.cols-10 td:nth-child(3) { width: 9%; }
table.cols-10 th:nth-child(4), table.cols-10 td:nth-child(4) { width: 15.5%; }
table.cols-10 th:nth-child(5), table.cols-10 td:nth-child(5) { width: 15%; }
table.cols-10 th:nth-child(6), table.cols-10 td:nth-child(6) { width: 15%; }
table.cols-10 th:nth-child(7), table.cols-10 td:nth-child(7) { width: 5.5%; }
table.cols-10 th:nth-child(8), table.cols-10 td:nth-child(8) { width: 6.5%; }
table.cols-10 th:nth-child(9), table.cols-10 td:nth-child(9) { width: 6.5%; }
table.cols-10 th:nth-child(10), table.cols-10 td:nth-child(10) { width: 13%; }
table.cols-9 th:nth-child(1), table.cols-9 td:nth-child(1) { width: 5%; }
table.cols-9 th:nth-child(2), table.cols-9 td:nth-child(2) { width: 11%; }
table.cols-9 th:nth-child(3), table.cols-9 td:nth-child(3) { width: 25%; }
table.cols-9 th:nth-child(4), table.cols-9 td:nth-child(4) { width: 7.5%; }
table.cols-9 th:nth-child(5), table.cols-9 td:nth-child(5) { width: 7.5%; }
table.cols-9 th:nth-child(6), table.cols-9 td:nth-child(6) { width: 9%; }
table.cols-9 th:nth-child(7), table.cols-9 td:nth-child(7) { width: 8%; }
table.cols-9 th:nth-child(8), table.cols-9 td:nth-child(8) { width: 6%; }
table.cols-9 th:nth-child(9), table.cols-9 td:nth-child(9) { width: 21%; }
"""


def _slug(inner_html: str) -> str:
    plain = unescape(TAG_RE.sub("", inner_html)).lower()
    return "".join(c for c in plain if c.isalnum() or c in " -_").replace(" ", "-")


def add_heading_ids(markup: str) -> str:
    seen: dict[str, int] = {}

    def _replace(match: re.Match) -> str:
        tag, inner = match.group(1), match.group(2)
        base = _slug(inner)
        if not base:
            return match.group(0)
        count = seen.get(base, 0)
        seen[base] = count + 1
        anchor = base if count == 0 else f"{base}-{count}"
        return f'<{tag} id="{escape(anchor, quote=True)}">{inner}</{tag}>'

    return HEADING_RE.sub(_replace, markup)


def tag_wide_tables(markup: str) -> str:
    """Apply compact fixed column layout to wide tables (>= 8 columns or <!-- wide-table --> opt-in) without altering normal tables."""

    def _replace(match: re.Match) -> str:
        opt_in = bool(match.group(1))
        col_count = len(TH_RE.findall(match.group(3)))
        if opt_in or col_count >= 8:
            return f'<table class="wide-table cols-{col_count}">{match.group(2)}'
        return match.group(0)

    return TABLE_THEAD_RE.sub(_replace, markup)


def resolve_img_sources(markup: str, base_dir: Path) -> str:
    def _replace(match: re.Match) -> str:
        prefix, quote, src = match.group(1), match.group(2), match.group(3)
        if re.match(r"^(?:https?:|data:|file:)", src, re.IGNORECASE):
            return match.group(0)
        resolved = (base_dir / unquote(src)).resolve().as_uri()
        return f"{prefix}{quote}{escape(resolved, quote=True)}{quote}"

    return IMG_SRC_RE.sub(_replace, markup)


def export_pdf(source: Path, output: Path) -> None:
    text = source.read_text(encoding="utf-8")

    def embed_mermaid(match: re.Match) -> str:
        link = RENDERED_PNG.match(match.string, match.end())
        if link is None:
            raise ValueError(f"{source}: supply a rendered PNG link after each Mermaid block")
        image = link.group(1)
        if not (source.parent / image).is_file():
            raise FileNotFoundError(f"{source}: missing Mermaid export {image}")
        return f"![Mermaid diagram]({image})\n\n"

    text = MERMAID.sub(embed_mermaid, text)
    if re.search(r"^```mermaid", text, re.MULTILINE):
        raise ValueError(f"{source}: supply a rendered PNG link after each Mermaid block")
    text = text.replace("<!-- pagebreak -->", '<div class="pagebreak"></div>')
    renderer = MarkdownIt("gfm-like", {"linkify": False})
    markup = renderer.render(text)
    markup = add_heading_ids(markup)
    markup = tag_wide_tables(markup)
    markup = resolve_img_sources(markup, source.parent)
    document = HTML(
        string=f"<!doctype html><html lang='en'><meta charset='utf-8'>"
        f"<title>{escape(source.stem)}</title><style>{STYLE}</style>{markup}</html>",
    )
    document.write_pdf(output)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("sources", type=Path, nargs="+")
    for source in parser.parse_args().sources:
        export_pdf(source, source.with_suffix(".pdf"))
