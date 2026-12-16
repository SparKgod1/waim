from pathlib import Path
root = Path(__file__).resolve().parent
(root / 'index.html').write_text('<!doctype html>\n' + (root / 'page.html').read_text(encoding='utf-8'), encoding='utf-8')
print('Built index.html')
