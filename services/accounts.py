"""Loopback-only OAuth and account-scoped progress. No provider tokens on disk."""
import base64
from services.settings import data_dir, setting
import contextlib
import datetime
import hashlib
import json
import os
from pathlib import Path
import secrets
import sqlite3
import threading
import time
import urllib.parse as url
import urllib.request as http
from http.cookies import SimpleCookie

PROVIDERS = {
    'line': ('https://access.line.me/oauth2/v2.1/authorize', 'https://api.line.me/oauth2/v2.1/token'),
    'google': ('https://accounts.google.com/o/oauth2/v2/auth', 'https://oauth2.googleapis.com/token'),
}
ROOT = data_dir(Path(os.getenv('LOCALAPPDATA') or Path.home()))
DB = ROOT / 'progress.sqlite3'
pending, sessions = {}, {}
lock = threading.Lock()
def data_file(name):
    return json.loads((Path(__file__).resolve().parents[1]/'data'/name).read_text('utf8').split('=',1)[1].strip().rstrip(';'))


catalog = data_file('checklists.js')
guide = data_file('docguide.js')
guide_items = guide['base'] + [x for xs in guide['groups'].values() for x in xs]
plan_ids = (catalog.keys() - {'conditional'}) | {r['id'] for r in data_file('resources.js') if r['type'] == '政府'}


def credentials(provider):
    return tuple(setting(provider.upper() + '_' + k).strip()
                 for k in ('CLIENT_ID', 'CLIENT_SECRET'))


def enabled():
    return [p for p in PROVIDERS if all(credentials(p))]


def token():
    return secrets.token_urlsafe(32)


def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()


def prune():
    for table in (pending, sessions):
        for k in list(table):
            if table[k][0] <= time.time():
                del table[k]


def start(provider, callback):
    if provider not in enabled():
        raise ValueError()
    state, browser, nonce, verifier = token(), token(), token(), token()
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest()).decode().rstrip('=')
    with lock:
        prune()
        pending[state] = (time.time()+600, digest(browser), provider, callback, nonce, verifier)
    params = dict(response_type='code', client_id=credentials(provider)[0], redirect_uri=callback,
                  state=state, scope='openid', code_challenge=challenge, code_challenge_method='S256')
    if provider == 'line':
        params['nonce'] = nonce
    else:
        params['prompt'] = 'select_account'
    return PROVIDERS[provider][0] + '?' + url.urlencode(params), browser


def request_json(endpoint, data=None, bearer=None):
    req = http.Request(endpoint, data=url.urlencode(data).encode() if data else None)
    if bearer:
        req.add_header('Authorization', 'Bearer ' + bearer)
    with http.urlopen(req, timeout=10) as response:
        return json.load(response)


def finish(provider, state, browser, code, previous=''):
    with lock:
        prune()
        row = pending.get(state)
        if not row or row[1] != digest(browser) or row[2] != provider or not code:
            raise ValueError()
        del pending[state]
    client, secret = credentials(provider)
    data = request_json(PROVIDERS[provider][1], dict(grant_type='authorization_code',
                        code=code, redirect_uri=row[3], client_id=client,
                        client_secret=secret, code_verifier=row[5]))
    if provider == 'line':
        profile = request_json('https://api.line.me/oauth2/v2.1/verify',
                               dict(id_token=data['id_token'], client_id=client, nonce=row[4]))
        if profile.get('nonce') != row[4] or profile.get('aud') != client:
            raise ValueError()
    else:
        profile = request_json('https://openidconnect.googleapis.com/v1/userinfo',
                               bearer=data['access_token'])
    sub = profile.get('sub')
    if not isinstance(sub, str) or not sub:
        raise ValueError()
    sid = token()
    with lock:
        sessions.pop(digest(previous), None)
        sessions[digest(sid)] = (time.time()+3600, digest(json.dumps([provider,client,sub])), provider)
    return sid


def validate(data):
    if not isinstance(data,dict) or set(data) != {'plans','flags','current'}:
        raise ValueError()
    plans, flags = data['plans'], data['flags']
    if not isinstance(plans,dict) or not plans or not plans.keys() <= plan_ids or data['current'] not in plans:
        raise ValueError()
    if not isinstance(flags,dict) or not flags.keys() <= set('0123') or any(type(x)!=bool for x in flags.values()):
        raise ValueError()
    for key,d in plans.items():
        if not isinstance(d,dict) or set(d) != {'stage','items','reminder','extra'}:
            raise ValueError()
        if type(d['stage']) != int or d['stage'] not in range(7):
            raise ValueError()
        if not isinstance(d['reminder'],str) or (d['reminder'] and datetime.date.fromisoformat(d['reminder']).isoformat()!=d['reminder']):
            raise ValueError()
        if not isinstance(d['extra'],list) or len(d['extra'])>50 or any(not isinstance(x,str) or len(x)>500 for x in d['extra']):
            raise ValueError()
        allowed = catalog.get(key, guide_items) + (catalog['conditional'] if key in ('low','mid') else [])
        if not isinstance(d['items'],dict) or not d['items'].keys() <= set(allowed):
            raise ValueError()
        if any(type(x)!=int or x not in range(3) for x in d['items'].values()):
            raise ValueError()
    return data


def progress(owner, action, payload):
    DB.parent.mkdir(exist_ok=True, parents=True)
    with contextlib.closing(sqlite3.connect(DB)) as db, db:
        db.execute('BEGIN IMMEDIATE')
        db.execute('CREATE TABLE IF NOT EXISTS progress(owner TEXT PRIMARY KEY, rev TEXT, body TEXT)')
        row = db.execute('SELECT rev,body FROM progress WHERE owner=?',(owner,)).fetchone()
        rev = row[0] if row else ''
        if action == 'load':
            return dict(rev=rev, data=validate(json.loads(row[1])) if row else None)
        if payload.get('rev') != rev:
            return dict(error='conflict')
        if action == 'delete':
            db.execute('DELETE FROM progress WHERE owner=?',(owner,))
            return dict(rev='')
        if action != 'save':
            raise ValueError()
        body = json.dumps(validate(payload['data']),ensure_ascii=False)
        rev = token()
        db.execute('INSERT OR REPLACE INTO progress VALUES(?,?,?)',(owner,rev,body))
        return dict(rev=rev)


def respond(h, result, cookie='', html=False):
    content = result.encode() if html else json.dumps(result).encode()
    h.send_response(200)
    h.send_header('Cache-Control','no-store')
    h.send_header('Referrer-Policy','no-referrer')
    h.send_header('X-Frame-Options','DENY')
    h.send_header('Content-Type',('text/html' if html else 'application/json')+'; charset=utf-8')
    if cookie:
        h.send_header('Set-Cookie', cookie+'; HttpOnly; SameSite=Lax; Path=/')
    h.send_header('Content-Length',str(len(content)))
    h.end_headers()
    h.wfile.write(content)


def cookie(h, name):
    jar = SimpleCookie(h.headers.get('Cookie',''))
    return jar[name].value if name in jar else ''


def callback(h):
    path = url.urlsplit(h.path)
    query = url.parse_qs(path.query)
    try:
        provider = path.path.split('/')[2]
        sid = finish(provider, query['state'][0], cookie(h,'grace_path_flow'), query['code'][0], cookie(h,'grace_path_session'))
    except Exception:
        return respond(h,'登入未完成。請關閉此視窗，回到原頁重試。',html=True)
    respond(h,'登入完成，請回原頁確認進度。<script>window.close()</script>',
            'grace_path_session='+sid+'; Max-Age=3600',True)


def account(h, host, payload):
    action = payload['action']
    sid = digest(cookie(h,'grace_path_session'))
    with lock:
        prune()
        session = sessions.get(sid)
        if action == 'logout':
            sessions.pop(sid,None)
            return respond(h,{},'grace_path_session=; Max-Age=0')
    if action == 'start':
        provider = payload['provider']
        target, flow = start(provider, 'http://'+host+'/auth/'+provider+'/callback')
        return respond(h,dict(url=target),'grace_path_flow='+flow+'; Max-Age=600')
    if action == 'status':
        return respond(h,dict(providers=enabled(),provider=session[2] if session else '',
                              session=sid if session else ''))
    if not session or payload.get('session') != sid:
        return respond(h,dict(error='expired'))
    respond(h,progress(session[1],action,payload))
