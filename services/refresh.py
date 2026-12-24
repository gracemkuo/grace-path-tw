import json,re,time,hashlib,datetime,concurrent.futures,urllib.request,urllib.parse,urllib.robotparser,html,csv
from pathlib import Path
data=Path(__file__).resolve().parents[1]/'data'
def read(f):return json.loads((data/f).read_text('utf8').split('=',1)[1])
def get(url):
 req=urllib.request.Request(url,headers={'User-Agent':'GracePathResourceCheck/0.2'})
 with urllib.request.urlopen(req,timeout=8) as r:
  if urllib.parse.urlsplit(r.url).hostname!=urllib.parse.urlsplit(url).hostname:raise ValueError('redirect')
  return r.read(3000000).decode('utf8','replace')
def stable(txt):
 # 點閱數、線上人數和頁首時鐘每次造訪都會變，不算內容異動
 txt=re.sub(r'星期.\s*\d{1,2} ?: ?\d{2}','',txt)
 return re.sub(r'(點閱次數|點閱數|點閱率|瀏覽人次|瀏覽人數|線上人數)\D{0,4}[\d,]+',r'\1',txt)
def page(u):
 s=get(u)
 if s.startswith('%PDF'):raise ValueError('PDF')
 s=re.sub(r'(?is)<(script|style|footer|nav|header)\b.*?</\1>',' ',s)
 txt=' '.join(html.unescape(re.sub('<[^>]+>',' ',s)).split())
 title=re.search('(?is)<title[^>]*>(.*?)</title>',s)
 if len(txt)<150 or not title or '錯誤' in title[1]:raise ValueError('empty')
 return txt,title,hashlib.sha256(stable(txt).encode()).hexdigest()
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
   txt,title,fingerprint=page(u)
   before=old.get(u,{});base=before.get('base',fingerprint)
   if fingerprint!=base:
    # 有些頁面每次開啟都隨機換推薦內容。連讀兩次不同，就不能用指紋判斷異動，改由人工查
    time.sleep(delay)
    if page(u)[2]!=fingerprint:
     results[u]={'state':'請手查來源 內容每次不同'};continue
   phones=sorted(set(re.findall(r'02-\d{4}-\d{4}|0800-\d{3}-\d{3}',txt)))
   hits=re.findall(r'.{0,8}(?:申請資格|應備文件|服務對象|申請期間|補助對象).{0,23}',txt)
   results[u]=dict(state='異動待核' if fingerprint!=base else '初次擷取' if not before else '指紋相同',title=html.unescape(title[1].strip())[:90],base=base,hash=fingerprint,phones=phones[:50],sample=hits[:1],removed=sorted(set(before.get('phones',[]))-set(phones)))
  except Exception as e:results[u]={'state':'請手查來源 '+type(e).__name__}
  if 'hash' not in results[u] and u in old: results[u]={**old[u],**results[u]}
 return results
if __name__=='__main__':
 items=read('resources.js')
 with (data/'福利資源清單.csv').open('w',encoding='utf-8-sig',newline='') as f:
  w=csv.writer(f);w.writerow('識別碼 項目 對象 地區 類型 單位 誰可以問 金額或內容 下一步 電話 開始時間 截止時間 查證程度 來源 查閱日 關鍵詞'.split())
  for x in items:w.writerow([{'F':'已核對來源頁','S':'申請前再核對'}[x[k]] if k=='level' else x[k] for k in 'id name group scope type provider who amount action phone start until level url checked tags'.split()])
 out=data/'status.js'
 old=read('status.js')['sources'] if out.exists() else {}
 groups={}
 for x in items:
  u=x['url'];host='https://'+urllib.parse.urlsplit(u).netloc
  if x['type']!='索引' and u.startswith('https://') and '.pdf' not in u:groups.setdefault(host,set()).add(u)
 results={}
 with concurrent.futures.ThreadPoolExecutor(12) as pool:
  for r in pool.map(scan,groups.items()):results.update(r)
 for u,v in results.items():
  if 'base' in old.get(u,{}) and 'base' not in v:v['base']=old[u]['base']
 obj={'date':datetime.datetime.now().isoformat(timespec='minutes'),'sources':results}
 tmp=out.with_suffix('.tmp');tmp.write_text('window.audit = '+json.dumps(obj,ensure_ascii=False,indent=1),'utf8');tmp.replace(out)
 print(len(items),len(results),sum('hash' in x for x in results.values()))
