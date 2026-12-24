"""Browser fixture. Mock only provider responses, never run with production storage."""
import os
from pathlib import Path
import sys
import tempfile
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from services import accounts
import server

def mock(endpoint,data=None,bearer=None):
    if endpoint.endswith('/token'):
        return {'id_token': 'mock', 'access_token':'mock'}
    if endpoint.endswith('/verify'):
        return {'nonce':data['nonce'],'sub':'demo','aud':'demo'}
    return {'sub':'demo'}

if __name__=='__main__':
    for p in ('GOOGLE','LINE'):
        for field in ('CLIENT_ID','CLIENT_SECRET'):
            os.environ['GRACE_PATH_'+p+'_'+field]='demo'
    accounts.request_json=mock
    with tempfile.TemporaryDirectory() as tmp, server.ThreadingHTTPServer(('127.0.0.1',0),server.Handler) as site:
        accounts.DB=Path(tmp)/'test.db'
        server.log.PATH=Path(tmp)/'agent.jsonl'
        server.host='127.0.0.1:'+str(site.server_port)
        print('http://'+server.host,flush=True)
        site.serve_forever()
