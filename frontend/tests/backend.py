"""Run from frontend using the backend venv. No student data is written."""
import os, sys, json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
os.chdir(root.parent/'backend')
sys.path.insert(0,os.getcwd())
from fastapi.testclient import TestClient
from app.main import app
with TestClient(app,base_url='http://localhost:8000') as client:
    assert client.get('/openapi.json').json()==json.loads((root/'openapi.json').read_bytes())
    for path in ['auth/me','users/profile','notes','semester/current','coding/history','concept-maps','reports/weekly']:
        r=client.get('/api/v1/'+path)
        assert r.status_code in (401,403),(path,r.status_code)
    print('Schema and seven protected endpoints verified.')
