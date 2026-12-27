# Every piece of Japanese text the game can put on the page, as the page will hold it: string literals cut at ${...} and at
# HTML tags (a text node never spans either), trimmed. Scenery (signs, painted textures) is left out: it stays Japanese.
# usage: python3 i18n_extract.py <src dir> <out.json>
import re, os, sys, json, html
from html.parser import HTMLParser
SRC, OUT = sys.argv[1], sys.argv[2]
JP = re.compile(r'[぀-ヿ㐀-鿿]')
SKIP = ('world' + os.sep, os.path.join('char', 'mech_tex.js'), 'mikage_original', 'preview.', os.path.join('core', 'i18n'))
found, order = {}, []
def add(s, where):
    s = s.replace('　', ' ').strip(' \t\r\n')
    if not s or not JP.search(s): return
    if s not in found: found[s] = set(); order.append(s)
    found[s].add(where)
def cut(text, where):
    for part in re.split(r'<[^<>]*>', text):
        for line in part.split('\n'): add(html.unescape(line), where)
def unesc(s):
    def r(m):
        c = m.group(1)
        if c == 'n': return '\n'
        if c == 't': return ' '
        if c[0] == 'u': return chr(int(c[1:5], 16))
        if c[0] == 'x': return chr(int(c[1:3], 16))
        return c
    return re.sub(r'\\(u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|.)', r, s, flags=re.S)
def scan_js(t, where):
    i, n = 0, len(t)
    while i < n:
        c = t[i]
        if c == '/' and i + 1 < n and t[i + 1] == '/':
            j = t.find('\n', i); i = n if j < 0 else j; continue
        if c == '/' and i + 1 < n and t[i + 1] == '*':
            j = t.find('*/', i + 2); i = n if j < 0 else j + 2; continue
        if c in '\'"':
            j = i + 1; buf = []
            while j < n and t[j] != c and t[j] != '\n':
                if t[j] == '\\': buf.append(t[j:j + 2]); j += 2
                else: buf.append(t[j]); j += 1
            cut(unesc(''.join(buf)), where); i = j + 1; continue
        if c == '`':
            j = i + 1; buf = []
            while j < n and t[j] != '`':
                if t[j] == '\\': buf.append(t[j:j + 2]); j += 2
                elif t[j] == '$' and j + 1 < n and t[j + 1] == '{':
                    cut(unesc(''.join(buf)), where); buf = []
                    depth, k = 1, j + 2
                    while k < n and depth:
                        if t[k] == '{': depth += 1
                        elif t[k] == '}': depth -= 1
                        k += 1
                    scan_js(t[j + 2:k - 1], where); j = k
                else: buf.append(t[j]); j += 1
            cut(unesc(''.join(buf)), where); i = j + 1; continue
        i += 1
class Page(HTMLParser):
    def __init__(self): super().__init__(convert_charrefs=True); self.skip = 0; self.scripts = []; self.cur = None
    def handle_starttag(self, tag, attrs):
        if tag in ('script', 'style'): self.skip += 1; self.cur = [] if tag == 'script' else None
        for k, v in attrs:
            if v and k in ('aria-label', 'title', 'placeholder', 'alt'): add(v, 'index.html@' + k)
    def handle_endtag(self, tag):
        if tag in ('script', 'style'):
            self.skip -= 1
            if tag == 'script' and self.cur is not None: scan_js(''.join(self.cur), 'index.html<script>'); self.cur = None
    def handle_data(self, data):
        if self.skip:
            if self.cur is not None: self.cur.append(data)
        else:
            for line in data.split('\n'): add(line, 'index.html')
for root, _, files in os.walk(SRC):
    for f in sorted(files):
        p = os.path.join(root, f); rel = os.path.relpath(p, SRC)
        if any(s in rel for s in SKIP): continue
        if f.endswith('.js'): scan_js(open(p, encoding='utf-8').read(), rel)
        elif f.endswith('.html'): Page().feed(open(p, encoding='utf-8').read())
items = [{'id': i, 's': s, 'in': sorted(found[s])[:3]} for i, s in enumerate(order)]
json.dump(items, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
print(len(items), 'strings,', sum(len(x['s']) for x in items), 'characters')
