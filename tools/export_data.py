"""Refresh browser data after editing the verified local JSON, without reading source folders."""
from pathlib import Path
import json
root=Path(__file__).resolve().parents[1]
data=json.loads((root/'assets/data.json').read_text(encoding='utf-8'))
(root/'assets/data.js').write_text('window.WAIM_DATA = '+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
print('Updated assets/data.js')
