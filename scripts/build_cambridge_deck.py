import argparse
import json
import pathlib
import re
import time
import urllib.error
import urllib.parse
import urllib.request


HEADERS = {
    "User-Agent": "Mozilla/5.0",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8",
}

EMOJI_POOL = ["🦊", "🐼", "🦁", "🐯", "🐻", "🐨", "🐸", "🦉", "🐧", "🐺", "🐮", "🐵"]

POS_MAP = {
    "noun": "名词",
    "verb": "动词",
    "adjective": "形容词",
    "adverb": "副词",
    "preposition": "介词",
    "conjunction": "连词",
    "pronoun": "代词",
    "determiner": "限定词",
    "exclamation": "感叹词",
}

OVERRIDES = {
    "able": {
        "phonetic": "/ˈeɪ.bəl/",
        "meaning": "能够的；有能力的",
        "example": "Will she be able to cope with the work?",
        "collocation": "be able to",
    },
    "favor": {
        "meaning": "帮助；恩惠；赞同",
        "example": "Could you do me a favor and open the window?",
        "collocation": "do sb a favor",
    },
    "hay": {
        "meaning": "干草",
        "example": "The horses were fed with hay in the barn.",
        "collocation": "bale of hay",
    },
    "lot": {
        "meaning": "许多；大量",
        "example": "She eats lots of fruit.",
        "collocation": "a lot of",
    },
    "math": {
        "meaning": "数学",
        "example": "Math is one of her strongest subjects at school.",
        "collocation": "math class",
    },
}


def read_words(path):
    return [
        line.strip().lower()
        for line in path.read_text(encoding="utf-8").splitlines()
        if line.strip()
    ]


def strip_tags(text):
    return re.sub(r"<[^>]+>", "", text or "").strip()


def normalize_space(text):
    return re.sub(r"\s+", " ", (text or "").strip())


def fetch_cambridge_page(word, retries=3):
    url = (
        "https://dictionary.cambridge.org/dictionary/"
        f"english-chinese-simplified/{urllib.parse.quote(word)}"
    )
    last_error = None

    for attempt in range(retries):
        req = urllib.request.Request(url, headers=HEADERS)
        try:
            with urllib.request.urlopen(req, timeout=15) as response:
                return response.read().decode("utf-8", "ignore")
        except (urllib.error.URLError, urllib.error.HTTPError, TimeoutError) as error:
            last_error = error
            time.sleep(1 + attempt)

    raise last_error


def parse_first(pattern, html):
    match = re.search(pattern, html, re.S)
    if not match:
        return ""
    return normalize_space(strip_tags(match.group(1)))


def parse_ipa(html):
    ipa = parse_first(r'<span class="ipa dipa[^"]*"[^>]*>(.*?)</span>', html)
    if not ipa:
        return "/-/"
    ipa = ipa.replace("·", "")
    return f"/{ipa}/"


def parse_first_def_block(html):
    marker = 'def-block ddef_block'
    start = html.find(marker)
    if start < 0:
        return ""
    end = html.find('def-block ddef_block', start + len(marker))
    if end < 0:
        end = html.find("</div></div></div>", start)
    if end < 0:
        end = min(len(html), start + 5000)
    return html[start:end]


def parse_chinese_meaning(block):
    patterns = [
        r'<span class="trans dtrans dtrans-se\s+break-cj"[^>]*>([\s\S]*?)</span>\s*<div class="examp',
        r'<span class="trans dtrans dtrans-se\s+break-cj"[^>]*>([\s\S]*?)</span>\s*</div>',
    ]
    for pattern in patterns:
        match = re.search(pattern, block, re.S)
        if match:
            return normalize_space(strip_tags(match.group(1)))
    return ""


def parse_entry(word, html, index):
    block = parse_first_def_block(html)

    pos_raw = parse_first(r'<span class="pos dpos"[^>]*>(.*?)</span>', html)
    pos = POS_MAP.get(pos_raw.lower(), pos_raw or "词汇")
    english_def = parse_first(r'<div class="def ddef_d db"[^>]*>(.*?)</div>', block)
    chinese_meaning = parse_chinese_meaning(block)
    example = parse_first(r'<span class="eg deg">(.*?)</span>', block)

    if not chinese_meaning:
        chinese_meaning = "待补充释义"
    if not example:
        example = f"Learning {word} is helpful for vocabulary study."

    entry = {
        "word": word,
        "phonetic": parse_ipa(html),
        "type": pos,
        "meaning": chinese_meaning,
        "example": example,
        "collocation": f"{word} in context",
        "mnemonic": f"结合 Cambridge 释义和例句记忆 {word}。",
        "monsterEmoji": EMOJI_POOL[index % len(EMOJI_POOL)],
    }

    if word in OVERRIDES:
        entry.update(OVERRIDES[word])

    return entry


def build_entries(words, delay):
    entries = []
    for index, word in enumerate(words):
        html = fetch_cambridge_page(word)
        entries.append(parse_entry(word, html, index))
        if delay > 0:
            time.sleep(delay)
    return entries


def write_output(path, entries):
    payload = "module.exports = " + json.dumps(entries, ensure_ascii=False, indent=2) + ";\n"
    path.write_text(payload, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", required=True)
    parser.add_argument("--target", required=True)
    parser.add_argument("--limit", type=int, default=0)
    parser.add_argument("--delay", type=float, default=0.4)
    args = parser.parse_args()

    source = pathlib.Path(args.source)
    target = pathlib.Path(args.target)

    words = read_words(source)
    if args.limit > 0:
        words = words[: args.limit]

    entries = build_entries(words, args.delay)
    write_output(target, entries)
    print(json.dumps({"count": len(entries), "target": str(target)}, ensure_ascii=False))


if __name__ == "__main__":
    main()
