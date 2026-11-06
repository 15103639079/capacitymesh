"""从现有服务端导出公开目录，不读取任何业务数据库或密钥。"""
import json
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[2] / 'server'))
from app import CapacityMeshApp, PROVIDER_CONFIGS
app = object.__new__(CapacityMeshApp)
app.provider_configs = PROVIDER_CONFIGS
catalog = app.model_rates()
Path(__file__).with_name('catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=2)+'\n')
print(len(catalog['hosted_models']), '家供应商', sum(map(len, catalog['hosted_models'].values())), '个文本模型')
