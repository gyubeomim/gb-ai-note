"""Index published prose once so readers can search without loading every post."""
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
class ArticleText(HTMLParser):
    ignored = {"script", "style", "svg", "noscript", "template", "head"}
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.skip = 0
    def handle_starttag(self, tag, attrs):
        if tag in self.ignored:
            self.skip += 1
    def handle_endtag(self, tag):
        if tag in self.ignored:
            self.skip = max(0, self.skip - 1)
    def handle_data(self, data):
        if not self.skip and data.strip():
            self.parts.append(data.strip())

index = {}
for note in json.loads((ROOT/"notes.json").read_text(encoding="utf-8")):
    parser = ArticleText()
    parser.feed((ROOT/note.get("file", note["id"]+".html")).read_text(encoding="utf-8"))
    parser.close()
    index[note["id"]] = re.sub(r"\s+", " ", " ".join(parser.parts))
out = ROOT/"assets"/"search-index.json"
out.write_text(json.dumps(index, ensure_ascii=False, separators=(",",":"))+"\n", encoding="utf-8")
