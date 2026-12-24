import json,re,time,hashlib,datetime,concurrent.futures,urllib.request,urllib.parse,urllib.robotparser,html,csv
from pathlib import Path
root=Path(__file__).resolve().parent
def read(f):return json.loads((root/f).read_text('utf8').split('=',1)[1])
def get(url):
 req=urllib.request.Request(url,headers={'User-Agent':'GracePathResourceCheck/0.2'})
 with urllib.request.urlopen(req,timeout=8) as r:
  if urllib.parse.urlsplit(r.url).hostname!=urllib.parse.urlsplit(url).hostname:raise ValueError('redirect')
  return r.read(3000000).decode('utf8','replace')
def scan(group):
 site,urls=group
 try:
  rb=urllib.robotparser.RobotFileParser()
  try: rb.parse(get(site+'/robots.txt').splitlines())
  except urllib.error.HTTPError as e:
   if e.code!=404:raise
   rb.parse([])
  delay=max(1,rb.crawl_delay('GracePathResourceCheck') or 0)
 except Exception:return {u:{'state':'無法確認抓取規則'} for u in urls}
 results={}
 for u in urls:
  if not rb.can_fetch('GracePathResourceCheck',u) or delay>15:
   results[u]={'state':'請手查來源'};continue
  time.sleep(delay)
  try:
   s=get(u)
   if s.startswith('%PDF'):raise ValueError('PDF')
   s=re.sub(r'(?is)<(script|style|footer|nav|header)\b.*?</\1>',' ',s)
   txt=html.unescape(re.sub('<[^>]+>',' ',s))
   txt=' '.join(txt.split())
   title=re.search('(?is)<title[^>]*>(.*?)</title>',s)
   if len(txt)<150 or not title or '錯誤' in title[1]:raise ValueError('empty')
   fingerprint=hashlib.sha256(txt.encode()).hexdigest()
   before=old.get(u,{});base=before.get('base',fingerprint)
   phones=sorted(set(re.findall(r'02-\d{4}-\d{4}|0800-\d{3}-\d{3}',txt)))
   hits=re.findall(r'.{0,8}(?:申請資格|應備文件|服務對象|申請期間|補助對象).{0,23}',txt)
   results[u]=dict(state='異動待核' if fingerprint!=base else '初次擷取' if not before else '指紋相同',title=html.unescape(title[1].strip())[:90],base=base,hash=fingerprint,phones=phones[:50],sample=hits[:1],removed=sorted(set(before.get('phones',[]))-set(phones)))
  except Exception as e:results[u]={'state':'請手查來源 '+type(e).__name__}
  if 'hash' not in results[u] and u in old: results[u]={**old[u],**results[u]}
 return results
if __name__=='__main__':
 items=read('resources.js')
 with (root/'福利資源清單.csv').open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow('識別碼 項目 地區 類型 單位 關鍵詞 下一步 電話 來源 人工查閱日 截止時間'.split())
  for x in items:w.writerow([x[k] for k in 'id name scope type provider tags action phone url checked until'.split()])
 out=root/'status.js'
 old=read('status.js')['sources'] if out.exists() else {}
 groups={}
 for x in items:
  u=x['url'];host='https://'+urllib.parse.urlsplit(u).netloc
  if x['type']!='索引' and u.startswith('https://') and '.pdf' not in u:groups.setdefault(host,set()).add(u)
 results={}
 with concurrent.futures.ThreadPoolExecutor(6) as pool:
  for r in pool.map(scan,groups.items()):results.update(r)
 for u,v in results.items():
  if 'base' in old.get(u,{}) and 'base' not in v:v['base']=old[u]['base']
 obj={'date':datetime.datetime.now().isoformat(timespec='minutes'),'sources':results}
 tmp=out.with_suffix('.tmp');tmp.write_text('window.audit = '+json.dumps(obj,ensure_ascii=False,indent=1),'utf8');tmp.replace(out)
 print(len(items),len(results),sum('hash' in x for x in results.values()))
