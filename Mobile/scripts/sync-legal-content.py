# Usage (from repo root): python Mobile/scripts/sync-legal-content.py frontend/src/lib/legal/legalContent.tsx Mobile/lib/legal/legalContent.ts
"""Convert frontend/src/lib/legal/legalContent.tsx (JSX) into a plain-data TS
module for the mobile app, preserving wording, bold spans and links."""
import json
import re
import sys

src, out = sys.argv[1], sys.argv[2]
text = open(src, encoding="utf-8").read()

ENTITIES = {"&ldquo;": "“", "&rdquo;": "”", "&rsquo;": "’", "&lsquo;": "‘",
            "&amp;": "&", "&apos;": "'", "&quot;": '"', "&nbsp;": " ", "&mdash;": "—", "&ndash;": "–"}


def decode(s):
    for k, v in ENTITIES.items():
        s = s.replace(k, v)
    return s


def norm_ws(s):
    return re.sub(r"\s+", " ", s)


def parse_inline(html):
    """-> list of spans {text, bold?, href?}"""
    html = html.replace("{' '}", " ").replace('{" "}', " ")
    spans = []
    pos = 0
    pattern = re.compile(r"<strong[^>]*>(.*?)</strong>|<(?:Link|a)\s[^>]*href=\"([^\"]+)\"[^>]*>(.*?)</(?:Link|a)>", re.S)
    for m in pattern.finditer(html):
        if m.start() > pos:
            spans.append({"text": html[pos:m.start()]})
        if m.group(1) is not None:
            spans.append({"text": m.group(1), "bold": True})
        else:
            spans.append({"text": m.group(3), "href": m.group(2)})
        pos = m.end()
    spans.append({"text": html[pos:]})
    # normalise whitespace, decode entities, drop empties, trim ends
    result = []
    for sp in spans:
        sp["text"] = decode(norm_ws(sp["text"]))
        if re.search(r"<[a-zA-Z/]", sp["text"]):
            raise SystemExit("Unhandled tag in: " + sp["text"][:120])
        if sp["text"]:
            result.append(sp)
    if result:
        result[0]["text"] = result[0]["text"].lstrip()
        result[-1]["text"] = result[-1]["text"].rstrip()
    return [s for s in result if s["text"]]


def parse_blocks(jsx):
    blocks = []
    body = jsx.replace("<>", "").replace("</>", "")
    for m in re.finditer(r"<p[^>]*>(.*?)</p>|<ul[^>]*>(.*?)</ul>", body, re.S):
        if m.group(1) is not None:
            blocks.append({"type": "p", "spans": parse_inline(m.group(1))})
        else:
            items = [parse_inline(li) for li in re.findall(r"<li[^>]*>(.*?)</li>", m.group(2), re.S)]
            blocks.append({"type": "ul", "items": items})
    # sanity: nothing left outside p/ul
    leftover = re.sub(r"<p[^>]*>.*?</p>|<ul[^>]*>.*?</ul>", "", body, flags=re.S).strip()
    if leftover:
        raise SystemExit("Unparsed content: " + leftover[:200])
    return blocks


def parse_meta(name):
    m = re.search(r"export const " + name + r"[^=]*=\s*\{(.*?)\n\};", text, re.S)
    meta = {}
    for km in re.finditer(r"(\w+):\s*(?:'((?:[^'\\]|\\.)*)'|\"((?:[^\"\\]|\\.)*)\")", m.group(1), re.S):
        val = km.group(2) if km.group(2) is not None else km.group(3)
        meta[km.group(1)] = decode(val.replace("\\'", "'"))
    return meta


def parse_sections(name):
    start = text.index("export const " + name)
    end = text.index("\n];", start)
    chunk = text[start:end]
    sections = []
    for m in re.finditer(r"\{\s*id:\s*'([^']+)',\s*title:\s*'((?:[^'\\]|\\.)*)',\s*content:\s*\((.*?)\n    \),\s*\}", chunk, re.S):
        sections.append({"id": m.group(1), "title": decode(m.group(2).replace("\\'", "'")), "blocks": parse_blocks(m.group(3))})
    return sections


doc = {
    "TERMS_META": parse_meta("TERMS_META"),
    "TERMS_SECTIONS": parse_sections("TERMS_SECTIONS"),
    "PRIVACY_META": parse_meta("PRIVACY_META"),
    "PRIVACY_SECTIONS": parse_sections("PRIVACY_SECTIONS"),
}

header = '''/**
 * AUTO-GENERATED from frontend/src/lib/legal/legalContent.tsx — do not edit by hand.
 * The web page is the source of truth; regenerate this file when it changes so
 * the mobile Terms of Service and Privacy Policy stay word-for-word identical.
 */

export interface LegalSpan {
  text: string;
  bold?: boolean;
  /** Web path (e.g. "/data-deletion"), opened on the website */
  href?: string;
}

export type LegalBlock = { type: 'p'; spans: LegalSpan[] } | { type: 'ul'; items: LegalSpan[][] };

export interface LegalSection {
  id: string;
  title: string;
  blocks: LegalBlock[];
}

export interface LegalDocumentMeta {
  badge: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  version: string;
  summary: string;
  footerNote: string;
  supportLabel: string;
}
'''
parts = [header]
for key, typ in [("TERMS_META", "LegalDocumentMeta"), ("TERMS_SECTIONS", "LegalSection[]"),
                 ("PRIVACY_META", "LegalDocumentMeta"), ("PRIVACY_SECTIONS", "LegalSection[]")]:
    parts.append(f"\nexport const {key}: {typ} = {json.dumps(doc[key], indent=2, ensure_ascii=False)};\n")
open(out, "w", encoding="utf-8").write("".join(parts))

print("terms sections:", len(doc["TERMS_SECTIONS"]), "privacy sections:", len(doc["PRIVACY_SECTIONS"]))
for k in ("TERMS_SECTIONS", "PRIVACY_SECTIONS"):
    for s in doc[k]:
        print(" ", s["id"], "|", s["title"], "| blocks:", len(s["blocks"]))
