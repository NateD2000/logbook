"""Split app/index.html into dist/: a small index.html shell plus app.css and app.js.
Setup in chat copies app.css and app.js between artifacts on the server (copy_file),
so Claude only writes the ~1 KB shell. Run: python3 tools/build.py"""
import json, pathlib, re
root = pathlib.Path(__file__).resolve().parent.parent
s = (root / 'app' / 'index.html').read_text()
css = re.search(r'<style>(.*?)</style>', s, re.S).group(1)
js = re.search(r'<script>(.*?)</script>', s, re.S).group(1)
head = s[:s.index('<style>')]
body = s[s.index('<body>') + 6:s.index('<script>')]
shell = head + '<link rel="stylesheet" href="app.css">\n</head>\n<body>\n<script src="app.js"></script>\n</body>\n</html>\n'
# The markup goes in first, so the app code finds every element as before.
app = 'document.body.insertAdjacentHTML("afterbegin", ' + json.dumps(body).replace('</', '<\\/') + ');\n' + js
out = root / 'dist'; out.mkdir(exist_ok=True)
(out / 'index.html').write_text(shell); (out / 'app.css').write_text(css); (out / 'app.js').write_text(app)
print('dist:', len(shell), 'B shell,', len(css), 'B css,', len(app), 'B js')
