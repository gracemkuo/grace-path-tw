const $=x=>document.getElementById(x),E=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;"),B=(t,a,c='')=>'<button class="'+c+'" onclick="'+E(a)+'">'+E(t)+'</button>',A=(t,x,c='')=>'<a class="btn '+c+'" href="#'+x+'">'+t+'</a>',pick=id=>resources.find(r=>r.id===id),options=(xs,v)=>xs.map(x=>'<option '+(v===x?'selected':'')+'>'+E(x)+'</option>').join(''),online=location.protocol==='http:',pages={home:'說說近況',find:'查資源',docs:'備文件',letter:'看公文',human:'找真人',track:'我的進度'},cases=['我快繳不出房租了','生活費不夠，今天沒飯吃','住院的錢湊不出來','我一個人帶兩個孩子','家裡長輩需要照顧','我被裁員了','我收到補件通知','我想找真人談談']
let facts={},turn=0;let page='home',ctx=[],plans={},current='lownat',chosen='',area='未確認',flags={},draft='',letter='',preview='',model=false,topics=[],q='',kind='全部類型',scope='全部地區',group='全部對象',version=0
const key='grace-path-demo-v2'
try{
 const oldKey='lamp-demo-v2', oldTicket=localStorage.getItem(oldKey)
 if(oldTicket&&!localStorage.getItem(key)){
   localStorage.setItem(key,oldTicket)
   localStorage.removeItem(oldKey)
 }
}catch{}
// 縣市名單來自資料本身。新竹、嘉義有市也有縣，只說前兩個字時不猜。
const counties=[...new Set(resources.map(r=>r.scope))].filter(s=>s!=='全臺')
function countyOf(s){const t=s.replaceAll('台','臺').replaceAll('馬祖','連江'),hit=x=>counties.find(c=>c!=='臺北市'&&(x.includes(c)||!/新竹|嘉義/.test(c)&&x.includes(c.slice(0,2))));return hit(t.split(/戶籍|設籍/)[1]||'')||hit(t)}
function setArea(x){if(x===area)return;area=x;chosen='';scope=counties.includes(x)?x:'僅全臺'}
const ticket=()=>JSON.parse(localStorage.getItem(key)||'null'),put=t=>localStorage.setItem(key,JSON.stringify(t)),stages=['準備文件','已送件','待補件','複審中','已核准','未核准','暫停'],plan=()=>plans[current]??={items:{},stage:0,reminder:'',extra:[]}
function clearAll(){if(confirm('清除本頁進度與此瀏覽器的交接紀錄？已存入帳號的進度仍會保留。')){localStorage.removeItem(key);location.replace(location.pathname+'#home');location.reload()}}
function go(n){if(location.hash==='#'+n)render();else location.hash=n}
function render(){
 if(pendingRequest){version++;pendingRequest=false}
 const prev=page,active=document.activeElement,fid=active&&active.id,sel=active&&'selectionStart' in active?[active.selectionStart,active.selectionEnd]:null,y=window.scrollY||0
 page=location.hash.slice(1)||'home';if(!Object.hasOwn(pages,page)&&!['desk','audit'].includes(page))page='home'
 const same=prev===page
 $('menu').innerHTML=Object.entries(pages).map(([id,title])=>'<a class="'+(id===page?'on':'')+'" href="#'+id+'">'+title+'</a>').join('')
 $('screen').className=page+(same?'':' page-in')
 $('screen').innerHTML=({home,find,docs,letter:notice,human:()=>handoff(false),desk:()=>handoff(true),track,audit:monitor})[page]()
 if(page==='find')filterList();if(page==='letter'&&letter)parseNotice()
 if(!same){window.scrollTo(0,0);return}
 window.scrollTo(0,y)
 if(fid){const el=$(fid);if(el&&el.focus){el.focus({preventScroll:true});if(sel&&el.setSelectionRange)try{el.setSelectionRange(sel[0],sel[1])}catch{}}}
}
const toolset={classify(s){
 let hits=[];for(let [r,k] of [[/更生|出獄|出監|坐牢|服刑/,'aftercare'],[/街友|遊民|無家|流浪/,'homeless streetnat'],[/呼吸器|氧氣|抽痰|維生器材/,'powernat aid'],[/罕病|罕見/,'rare tfrdaid'],[/復康|(?<!直)接送|(?:坐車|交通).*(?:看病|看醫|醫院)|(?:看病|看醫|醫院).*(?:坐車|交通)/,'fukang ltcride'],[/尿布|奶粉|食物銀行|物資/,'food ccra help'],[/電費|水費|瓦斯|[停斷][水電]/,'urgent tzuchi help'],[/急難|救急|慈善|基金會/,'urgent tzuchi pxaid redcross privlist'],[/助聽器|輔具|輪椅/,'aid discard'],[/學貸|就學貸款/,'loan'],[/失智|走丟|走失/,'dementia care'],[/發展遲緩|早療|早期療育/,'earlytpe childhealth'],[/移工|欠薪|(?:沒|不)(?:有)?(?:給|發|付)(?:我)?(?:薪|工資)/,'labor wage'],[/房租|租金|房東|租屋/,'rent rentmgr'],[/懷孕|孕婦|生產|產檢|生孩子/,'birth prenatal preg'],[/喪葬|過世|往生|火化|骨灰/,'funeralnat funerallow cremfree survivor laborsurvivor'],[/職災|工傷|上班受傷/,'injury'],[/健保費|欠健保/,'nhihelp'],[/憂鬱|失眠|心情/,'calm talk15'],[/原住民/,'indigpension indigedu'],[/榮民/,'vet'],[/老農|農民|漁民/,'farmer farmins'],[/失業|沒工作|裁員|資遣|離職|找工作/,'work job'],[/低收|生活費|零工|沒有?錢|經濟|收入|薪水|不夠用|繳不出|扶養/,'low mid'],[/學費|上學/,'school'],[/寶寶|嬰兒|未滿兩歲|一歲|育兒/,'baby'],[/小孩|孩子|育兒|小朋友|兒子|女兒/,'child ccf'],[/單親|離婚|一個人帶/,'family'],[/看護|住院|開刀/,'nurse'],[/長輩|長照|失能|照顧|老人|中風|臥床|看護/,'care carer elder oldpension ltcpay'],[/醫藥|生病|看醫|醫療|住院|手術|看病/,'health nanshan tzuchi'],[/障礙|身障/,'disabled'],[/高利貸|債|欠錢|法律|駁回|追繳/,'legal'],[/拿不到|失聯|補件|證明/,'low'],[/新住民|外籍/,'foreign']])if(r.test(s))hits.push(...k.split(' '));return hits},
 // 上面的規則都沒對到時，用資源清單自己的關鍵詞找。太籠統的詞不算。
 lookup(s){const t=s.replaceAll('台','臺'),vague=/^(補助|津貼|福利|申請|經濟|證明|補件|家庭|諮詢|協助|政府|服務|免費|臺北.?|費用|生活|照顧)$/
  return resources.map(r=>[r.id,r.tags.split(' ').filter(w=>w.length>1&&!vague.test(w)&&t.includes(w)).join('').length]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,6).map(x=>x[0])},
 search(ids){const ok=r=>r&&!(!['未確認','臺北市'].includes(area)&&r.scope==='臺北市')&&!expired(r);return [...new Set(ids.map(id=>ok(pick(id))?id:fallback[id]))].map(pick).filter(ok)},
 // 知道縣市後，補上當地窗口、生育與長者項目，以及和主題相符的實物銀行、輔具、看護、喪葬項目。
 // 規則和 services/agent/loop.py 的 nearby 相同。當地有看護或喪葬規定時，不再列全國的概略說明。
 nearby(rr,ids){if(!counties.includes(area)||!rr.length)return rr
 const has=xs=>xs.some(x=>ids.includes(x)),here=resources.filter(r=>r.scope===area&&!expired(r)),
 exact=here.filter(r=>localTopics.some(([end,xs])=>end.test(r.id)&&has(xs))),
 near=area==='臺北市'?[]:here.filter(r=>r.type==='窗口'||r.group.includes('懷孕育兒')&&has(['birth','baby'])||r.group.includes('長者')&&has(['elder','care'])),
 rest=rr.filter(r=>!(r.id==='nursenat'&&exact.some(x=>/nurse(65)?$/.test(x.id))||r.id==='funerallaw'&&exact.some(x=>x.id.endsWith('funeral'))))
 return [...new Set([...(rest[0]===rr[0]?[rr[0]]:[]),...exact,...near,...rest])]}}
const localTopics=[[/food$/,['food']],[/aidctr$/,['aid','disabled']],[/nurse(65)?$/,['nurse']],[/funeral$/,['funeralnat']],[/ask$/,['nurse','funeralnat']]]
// 臺北市項目不適用，或項目已截止時，依 data/fallback.js 改列全國或新年度的項目。
const expired=r=>Date.now()>Date.parse(r.checked+'T00:00:00+08:00')+30*864e5||(r.until&&Date.now()>Date.parse(r.until))||audit.sources[r.url]?.state==='異動待核'
async function post(endpoint,b){const r=await fetch('/'+endpoint,{method:'POST',headers:{'X-Grace-Path':'1'},body:b});if(!r.ok)throw Error();return r.json()}
// 危機規則在 data/safety.js，與 services/agent/loop.py 共用。寧可多提醒，不可漏掉。
// 1957 每天 8 時到 22 時（臺灣時間）有人接。
const closed1957=()=>{const h=new Date(Date.now()+8*36e5).getUTCHours();return h<8||h>=22}
const urgentNote=()=>'<div class="note danger"><b>先處理今天的食物和住處</b>\n'+(closed1957()?
 '福利諮詢專線 <a href="tel:1957">1957</a> 每天 8 時到 22 時有人接，現在還沒開。\n<b>今晚可以先這樣做</b>\n・身體很不舒服、餓到沒力氣或快昏倒，撥 <a href="tel:119">119</a>。\n・沒有安全的地方過夜，撥 <a href="tel:110">110</a> 或到最近的派出所，請警察協助。各地能提供的幫忙不同，先說清楚你今晚沒有地方去。\n<b>早上 8 時後</b>\n撥 1957，說「我沒有東西吃」或「我沒有地方住」，請對方轉介急難救助和食物銀行。':
 '現在就可以撥 <a href="tel:1957">1957</a>（每天 8 時到 22 時），說「我沒有東西吃」或「我沒有地方住」，請對方轉介急難救助和食物銀行。不必先備齊申請文件。\n22 時以後，身體不舒服撥 <a href="tel:119">119</a>，沒有安全的地方過夜撥 <a href="tel:110">110</a>。')+'</div>'
const crisis=s=>Object.keys(safetyRules).filter(k=>safetyRules[k].some(p=>new RegExp(p).test(s.replace(/\s/g,''))))
async function ask(s){
 s=s.trim();if(!s)return;const tick=++version;pendingRequest=false

 if(/台北市|臺北市/.test(s)&&!/不在|沒有設籍|沒設籍/.test(s))setArea('臺北市')
 if(/其他縣市|不在[台臺]北/.test(s))setArea('其他縣市')
 const county=countyOf(s)
 if(county&&(s.length<5||/住|戶籍|設籍/.test(s)))setArea(county)
 else if(/住|戶籍|設籍/.test(s)&&/新竹|嘉義/.test(s))setArea('其他縣市')
 const alerts=crisis(s),selfharm=alerts.includes('selfharm'),danger=alerts.includes('danger'),risk=selfharm||danger,urgent=alerts.includes('basic'),doc=/公文|通知|補件|補正|收到信/.test(s)
 if(!risk&&!urgent&&/真人|志工|社工|找人談/.test(s))return go('human')
 if(online&&!risk&&!urgent&&!doc&&await consult(s,tick))return
 let ids=toolset.classify(s),used=false
 if(!risk&&!urgent){
 const age=s.match(/(\d{1,2}|[一二兩三四五六七八九十])歲/),negative=/沒有|沒給|拿不到|不給|無法/.test(s)
 if(age){facts.age=age[1];if(['0','1','一'].includes(facts.age))ids.unshift('baby')}
 if(/不想回答|跳過/.test(s)){facts[turn]='skip'}
 else if(/離職證明/.test(s)||turn==='job'&&/^(有|沒有|還沒|拿不到)$/.test(s)){facts.job=negative||/還沒/.test(s)?'no':'yes';ids.unshift('work');if(!/低收/.test(s))ids=ids.filter(x=>x!=='low')}
 if(/沒錢吃|食物|餐費|吃飯/.test(s))ids.unshift('help','food')
 if(/未核准|不予核定/.test(s))ids.unshift('legal')
 }
 if(model&&!risk&&!urgent&&!doc){$('wait').textContent=' 正在本機分析…';try{ids.push(...await post('classify',s));used=true}catch{}}
 if(tick!==version||page!=='home')return
 if(!ids.length&&!topics.length&&!risk&&!urgent&&!doc)ids=toolset.lookup(s)
 const district=resources.find(r=>r.id.startsWith('ctr')&&s.includes(r.name.slice(0,2)))
 if(district)ids.unshift(district.id)
 topics=[...new Set([...ids,...topics])]
 let rr=toolset.nearby(toolset.search(topics),topics),out=''
 if(selfharm)out='<div class="note danger">謝謝你願意說出來。你的安全比任何申請都重要。現在就可以撥 <a href="tel:1925">1925</a> 安心專線，24 小時免付費，有人會聽你說，也可以撥生命線 <a href="tel:1995">1995</a>。如果已經受傷，或怕自己會馬上做出傷害自己的事，請撥 <a href="tel:119">119</a> 或 <a href="tel:110">110</a>，並請身邊的人陪著你。</div>'
 if(danger)out+='<div class="note danger">請先到安全處。有立即危險請撥 <a href="tel:110">110</a> 或 <a href="tel:119">119</a>，保護求助可撥 <a href="tel:113">113</a>。不必等線上回覆。</div>'
 if(urgent)out+=urgentNote()+B('查社福中心',"searchFor('社工')")
 if(doc)out+=A('拍照或讀取通知','letter','primary')
 if(/失聯|拿不到|無法取得/.test(s))out+='<p>若聯絡親人有風險，請先保護自己。可以請承辦人說明能否查調，或如何陳述難以取得證明的原因。</p>'
 if(!risk&&!urgent){
 turn=area==='未確認'&&!facts.place?'place':area==='其他縣市'&&!facts.county?'county':topics.includes('work')&&!facts.job?'job':topics.includes('child')&&!facts.age?'age':'next'
 let follow={place:'你目前住在哪個縣市？',county:'戶籍在哪個縣市？各地加碼多半看戶籍。',job:'離職時，公司有給你離職證明嗎？',age:'孩子目前幾歲？',next:'可以先核對文件，或請真人協助判斷。'}[turn]
 if(facts.job==='no'&&rr.some(r=>r.id==='work'))out+='<p>拿不到離職證明時，可以問公立就業服務機構，能否經同意改以書面說明原因。</p>'+B('查看失業給付文件',"selectPlan('work')")
 if(rr.length)out+='<small>依照你提到的情況，先查 '+[...new Set(rr.slice(0,3).map(r=>r.name))].join('、')+'。</small>'
 if(turn==='job')out+=B('有',"ask('有')")+B('沒有',"ask('沒有')")
 if(turn!=='next'&&rr.length)out+=B('跳過',"ask('跳過')")
 out+='<p>'+(rr.length?'這些是可以先問的方向，還要由承辦單位確認。'+follow:doc?'先看看信上有沒有期限。':'我還不確定該找哪一種協助。可以說說目前最急的困難，或撥 1957 詢問（每天 8 時到 22 時）。')+'</p>'
 if(turn==='place')out+=B('住臺北市',"ask('我住臺北市')")+B('其他縣市',"ask('其他縣市')");else if(turn==='county')out+=counties.slice(1).map(c=>B(c,"ask('我住"+c+"')")).join('');else out+='<small>目前地區　'+area+'</small>'
 }
 ctx.push('<div class="user">'+E(s)+'</div><div class="reply">'+out+' '+A('找真人','human')+'</div>')
 if(!risk&&rr.length)ctx.push('<details><summary>可能相關的服務（'+rr.length+'）</summary>'+rr.slice(0,4).map(card).join('')+(rr.length>4?'<details><summary>更多方向</summary>'+rr.slice(4).map(card).join('')+'</details>':'')+'</details>')
 ctx.push('<small>'+(used?'本機模型與規則':'本機規則')+'　已比對來源清單，沒有替你送件。</small>')
 render();document.querySelectorAll('.user')[document.querySelectorAll('.user').length-1].scrollIntoView()
}
function card(r){
 let old=expired(r)
 return '<article class="resource-card"><small>'+r.scope+' ／ '+r.provider+' ／ '+r.type+'</small><h3>'+r.name+'</h3><p>'+(old?'已截止或待重新確認，請先查原始頁面。':(r.start&&Date.now()<Date.parse(r.start)?'<b>尚未開始，'+r.start.slice(0,16).replace('T',' ')+' 起。</b><br>':'')+'<b>誰可以問</b>　'+r.who+'<br><b>金額或內容</b>　'+r.amount+'<br><b>下一步</b>　'+r.action)+'</p>'+(r.phone&&!old?'<a class="btn primary" href="tel:'+r.phone+'">'+r.phone+'</a>':'')+(canPrepare(r)&&!old?B('核對文件',"selectPlan('"+r.id+"')"):'')+B('請顧問協助',"requestHelp('"+r.id+"')")+'<br><small><a target="_blank" rel="noreferrer" href="'+r.url+'">查看來源 ↗</a>　查閱 '+r.checked+(r.until?'　到期 '+r.until.slice(0,16).replace('T',' '):'')+'<br>'+(r.level==='F'?'已核對來源頁內容，仍以受理單位審核為準。':'重點摘自來源簡介，申請前請再核對金額與條件。')+'</small></article>'
}
function requestHelp(id){draft='我想詢問「'+pick(id).name+'」，請問第一步怎麼做？';go('human')}
function find(){return '<h1>找福利與服務</h1><input value="'+E(q)+'" id="keyword" placeholder="試試 1957、租屋、文山、家扶" aria-label="搜尋" oninput="q=this.value;filterList()"><div id="tools"><select aria-label="地區" onchange="scope=this.value;chosen=\'\';filterList()">'+options(['全部地區','僅全臺',...counties],scope)+'</select><select aria-label="類型" onchange="kind=this.value;filterList()">'+options(['全部類型','政府','專線','民間','窗口','索引'],kind)+'</select>'+B('重設',"searchFor('')")+'</div><h2>你想幫誰找？</h2><div id="groups">'+groups.map(g=>'<button aria-pressed="'+(g===group)+'" onclick="pickGroup(\''+g+'\')">'+g+'</button>').join('')+'</div><p><small>收錄 '+resources.length+' 筆，不是全部福利。選了縣市，會先列當地項目，再列全臺項目。沒看到的加碼，請問戶籍地公所或 1957。免費諮詢另有標示，其他電話費及服務條件請洽各單位。</small></p><div id="matches"></div>'}
const groups=['全部對象','長者','兒童少年','懷孕育兒','學生','身心障礙','低收急難','工作失業','醫療健康','長照照顧','租屋居住','單親家庭','心理支持','受害保護','原住民','新住民','榮民','農漁民','稅務','一般民眾','社福中心']
function pickGroup(g){group=g;document.querySelectorAll('#groups button').forEach(b=>b.ariaPressed=String(b.textContent===g));filterList()}
function searchFor(x){q=x;group='全部對象';kind='全部類型';scope='全部地區';go('find')}
function filterList(){const norm=x=>x.toLowerCase().replaceAll('台','臺').replace(/[- ]/g,'')
 let rows=resources.filter(r=>inScope(r)&&(kind==='全部類型'||kind===r.type)&&(group==='全部對象'||r.group.split(' ').includes(group))&&q.trim().split(/\s+/).every(k=>norm([r.id==="legal"?"法扶":"",r.name,r.phone,r.tags,r.group,r.who,r.action,r.provider,r.scope].join(' ')).includes(norm(k))))
 localFirst(rows)
 $('matches').innerHTML=rows.length?'<h2>'+rows.length+' 筆結果</h2>'+rows.map(card).join(''):'<div class="note">這份清單還沒收錄相符資料。可洽 1957 或用其他平台找找看。</div>'+card(pick('ifare'))+card(pick('help'))}
const {conditional,...lists}=documentCatalog
const conditions=['設籍且實際住在臺北市','家中有人在學','打零工或無固定雇主','和親屬失聯或聯絡有風險']
function selectPlan(id){current=chosen=id;go('docs')}
// 沒有指定項目時，臺北市用市府的低收入戶，其他地方用各縣市通用的項目，避免準備錯文件。
const usual=()=>scope==='臺北市'?'low':'lownat'
function settle(){if(plans[current]||chosen===current)return;const ids=preparable().map(r=>r.id);if(['low','lownat'].includes(current)||!ids.includes(current))current=ids.includes(usual())?usual():ids[0]||current}
// 有專屬清單的用專屬清單，其他政府補助用 data/docguide.js 的通用準備項目。
const canPrepare=r=>!!lists[r.id]||r.type==='政府'&&!r.name.includes('尚未開放')
const itemsFor=id=>lists[id]||[...docGuide.base,...pick(id).group.split(' ').flatMap(g=>docGuide.groups[g]||[])]
const inScope=r=>scope==='全部地區'||r.scope==='全臺'||r.scope===scope
const localFirst=rows=>{const last=r=>(r.scope==='全臺')===counties.includes(scope);return rows.sort((a,b)=>last(a)-last(b))}
const preparable=()=>localFirst(resources.filter(r=>canPrepare(r)&&!expired(r)&&inScope(r)&&(group==='全部對象'||r.group.split(' ').includes(group))))
function narrow(){const ids=preparable().map(r=>r.id);if(ids.length&&!ids.includes(current))current=ids.includes(usual())?usual():ids[0];render()}
function picker(){
 const rows=preparable();if(!rows.some(r=>r.id===current))rows.unshift(pick(current))
 return '<div class="picker"><label>縣市<select id="pick-scope" aria-label="縣市" onchange="scope=this.value;narrow()">'+options(['全部地區','僅全臺',...counties],scope)+'</select></label><label>對象<select id="pick-group" aria-label="對象" onchange="group=this.value;narrow()">'+options(groups.filter(g=>g!=='社福中心'),group)+'</select></label><label>項目（'+rows.length+'）<select id="pick-item" aria-label="選擇申請項目" onchange="current=chosen=this.value;render()">'+[...new Set(rows.map(r=>r.scope))].map(s=>'<optgroup label="'+s+'">'+rows.filter(r=>r.scope===s).map(r=>'<option value="'+r.id+'" '+(r.id===current?'selected':'')+'>'+r.name+'</option>').join('')+'</optgroup>').join('')+'</select></label></div>'}
function entries(){
 let a=[...itemsFor(current)]
 if(['low','mid'].includes(current))conditional.forEach((item,i)=>{if(flags[i+1])a.push(item)})
 return a
}
function scriptFor(x){return '我想辦理'+pick(current).name+'，目前拿不到「'+x.split('｜')[0]+'」。'+(x.startsWith('離職')?'請問取得有困難時，可否經就服機構同意，以書面釋明理由代替？':x.includes('親屬')?'我無法安全聯繫親人。可否由機關查調，或安排社工協助說明？':x.includes('收入')?'我沒有固定雇主，請問可以如何證明收入？':'可以請機關查調或用其他資料說明嗎？')+' 想確認補件期限和送件方式。'}
function docs(){settle();let r=pick(current),d=plans[current]||{items:{}},local=['low','mid'].includes(current),own=!!lists[current],tel=r.phone||resources.find(x=>x.type==='窗口'&&x.scope===r.scope&&x.id.endsWith('win'))?.phone||'1957',items=entries()
 let head='<h1>小路陪你備齊文件</h1>'+picker()+'<p><a href="'+r.url+'" target="_blank" rel="noreferrer">主管機關說明 ↗</a>　'+r.checked+' 查閱</p>'
 if(!expired(r)&&!own)head+='<p><b>誰可以問</b>　'+r.who+'<br><b>金額或內容</b>　'+r.amount+'<br><b>下一步</b>　'+r.action+'</p><div class="note">下面是一般常會用到的資料，還沒有逐項核對這個補助的官方規定，也不是每樣都要。先打 <a href="tel:'+tel+'">'+tel+'</a> 問清楚要帶什麼。</div>'
 if(expired(r))return head+'<p>此清單待複核。請先查原始公告。</p>'+A('請人協助','human')
 if(local)head+='<p>請只勾選確定的情況。</p>'+conditions.map((x,i)=>'<label><input type="checkbox" '+(flags[i]?'checked':'')+' onchange="flags['+i+']=this.checked;render()">'+x+'</label>').join('')
 if(local&&!flags[0])return head+'<div class="note">不確定戶籍或住在外縣市？請先向 1957 確認受理地區，避免準備錯誤資料。</div>'+A('查詢全臺資源','find')+A('找真人','human')
 let count=items.filter(x=>d.items[x]===1).length
 return head+'<h2 id="doc-count">已核對 '+count+' / '+items.length+' 項</h2><progress id="doc-progress" value="'+count+'" max="'+items.length+'"></progress><p>這是自我核對用的起始清單，實際應備文件由受理單位確認。</p>'+items.map((x,i)=>{let [n,h]=x.split('｜');return '<article class="doc-item" data-i="'+i+'"><label><input type="checkbox" '+(d.items[x]===1?'checked':'')+' onchange="mark('+i+',this.checked?1:0)"><b>'+n+'</b></label><p>'+h+'</p><span class="blocked-wrap">'+B(d.items[x]===2?'取消受阻':'我拿不到這份文件','mark('+i+','+(d.items[x]===2?0:2)+')')+'</span><span class="blocked-area">'+(d.items[x]===2?'<div class="note info">'+scriptFor(x)+'</div>'+B('帶著問題找真人','draft=scriptFor(entries()['+i+']);go("human")','primary'):'')+'</span></article>'}).join('')+B('列印清單','print()')+A('看公文','letter')+A('記下進度','track','primary')}
function mark(i,v){
 plan().items[entries()[i]]=v
 const box=document.querySelector&&document.querySelector('.doc-item[data-i="'+i+'"]')
 if(!box){render();return}
 const items=entries(),count=items.filter(x=>plan().items[x]===1).length
 const check=box.querySelector('input[type=checkbox]');if(check)check.checked=v===1
 const head=$('doc-count');if(head)head.textContent='已核對 '+count+' / '+items.length+' 項'
 const bar=$('doc-progress');if(bar){bar.value=count;bar.max=items.length}
 const btn=box.querySelector('.blocked-wrap button')
 if(btn){btn.textContent=v===2?'取消受阻':'我拿不到這份文件';btn.setAttribute('onclick','mark('+i+','+(v===2?0:2)+')')}
 const area=box.querySelector('.blocked-area')
 if(area)area.innerHTML=v===2?'<div class="note info">'+scriptFor(entries()[i])+'</div>'+B('帶著問題找真人','draft=scriptFor(entries()['+i+']);go("human")','primary'):''
 if(v===1)celebrate(i)
}
const sample='請於民國116年3月15日前補送薪資證明及學生證影本，供審查。承辦人：範例窗口。'
function notice(){return '<h1>拍照看懂政府公文</h1><h3>小路陪你讀通知</h3><p>只用虛構通知。圖片先在瀏覽器縮小，再交給這台電腦的 Windows 繁中辨識。請核對容易看錯的日期、數字及否定詞。</p>'+(online?'<label>拍照或選圖片<input type="file" accept="image/*" onchange="readPhoto(this.files[0])"></label><img id="pic" alt="通知預覽" hidden><p id="ocrmsg" role="status"></p>':'<div class="note">要辨識照片，請用資料夾中的「啟動恩典有路.cmd」開啟。也可直接貼上文字。</div>')+B('使用虛構通知',"letter=sample;render()")+B('清除本頁',"letter='';render()")+'<h2>原文與校對</h2><textarea id="raw" rows="5" maxlength="6000" aria-label="公文原文" oninput="letter=this.value;$(\'analysis\').innerHTML=\'\'">'+E(letter)+'</textarea>'+B('幫我讀通知','parseNotice()','primary')+'<div id="analysis" aria-live="polite"></div>'}
async function readPhoto(f){if(!f)return;const msg=$('ocrmsg'),raw=$('raw');msg.textContent='正在辨識…';raw.value=letter='';$('analysis').innerHTML='';try{
 let bmp=await createImageBitmap(f),c=document.createElement('canvas'),ratio=Math.min(1,2200/Math.max(bmp.width,bmp.height));c.width=bmp.width*ratio;c.height=bmp.height*ratio;c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);bmp.close()
 let b=await new Promise(resolve=>c.toBlob(resolve,'image/jpeg',.94));if(!msg.isConnected)return;$('pic').src=c.toDataURL('image/jpeg',.7);$('pic').hidden=false
 let t=await post('ocr',b);if(!msg.isConnected)return;if(!t.trim())throw Error();letter=raw.value=t.slice(0,6000);msg.textContent='請先對照照片修改錯字，再按「幫我讀通知」。'}catch{msg.textContent='未能辨識。請重拍清晰正面照，或手動輸入後找真人核對。'}}
function parseNotice(){let x=letter.replace(/\s/g,''),dates=x.match(/(?:民國)?\d{2,4}[年.\/-]\d{1,2}[月.\/-]\d{1,2}日?|\d{1,2}月\d{1,2}日|(?:送達|文到|收受)[^，。]{0,10}日/g)||[],names=['薪資證明','收入證明','戶口名簿','戶籍謄本','離職證明','身分證','租賃契約','學生證','存摺','診斷證明','在學證明','申請表'].filter(y=>x.includes(y)),bad=/駁回|不予|未核准|未通過|不符|撤銷|訴願|追繳/.test(x),ok=!bad&&/補件|補送|補正|補交|補附/.test(x)&&!/免|無須|毋須|不必|不需|不用|不須|不再|已補|勿|不得|無需/.test(x)
 let contact=x.match(/(?:承辦人|聯絡人|電話|聯絡方式).{1,28}?(?=。|，|$)/g)||[]
 preview=ok&&names.length?'向承辦人核對補件項目、期限及送件方式：'+names.join('、'):'向原承辦人確認通知內容及期限'
 $('analysis').innerHTML='<div class="note">'+(bad?'可能涉及不利決定。保留原件與送達日期，儘快問承辦人或法扶確認理由及救濟期限。':ok?'可能要求補件。請核對每項份數、送件方式與截止日。':'無法安全判讀，請找真人核對，勿自行假定要補件。')+'</div><p>文件字樣（未必都要交）　'+(names.join('、')||'未辨識')+'</p><p>日期線索　'+E(dates.join('、')||'未辨識')+'。不自動設定期限。</p><p>聯絡線索　'+E(contact.join('、')||'請看原文')+'</p>'+(bad?card(pick('legal')):'')+'<label>加入哪一件申請？</label>'+picker()+'<textarea aria-label="確認待辦" maxlength="500" id="newtask">'+preview+'</textarea>'+B('我已核對，加入待辦',"if($('newtask').value.trim()){plan().extra.push($('newtask').value.trim());go('track')}",'primary')+B('請真人協助',"draft=preview;go('human')")}
function handoff(desk){let t=ticket(),top='<h1>'+(desk?'公益顧問工作台':'找真人公益顧問')+'</h1><div class="note">本機演練，沒有外部人員在線。請用同一瀏覽器開兩個分頁扮演雙方。交接文字會留在此瀏覽器，試用後請清除。'+(desk?'':'<br><a target="_blank" href="#desk">開啟顧問工作台 ↗</a>')+'</div>'
 if(!desk)top+='<p>需要實際協助可直接撥 <a href="tel:1957">1957</a>，或聯絡原通知上的承辦人。</p>'+B('找各區社工',"searchFor('社工')")+B('查法扶',"searchFor('法扶')")
 if(!t)return top+(desk?'<p>目前沒有待接案件。</p>':'<h2>交接前先確認</h2><p>只分享下方內容。請勿提供姓名、身分證、住址、電話或帳號。</p><textarea id="summary" rows="5" maxlength="450" aria-label="交接摘要">'+E(draft||'我想了解'+(topics.map(id=>pick(id)?.name).filter(Boolean).slice(0,3).join('、')||'可以申請哪些資源')+'，請陪我確認下一步。')+'</textarea><label><input id="consent" type="checkbox">我同意把這段虛構摘要交給本機模擬顧問</label>'+B('建立交接','sendTicket()','primary')+'<p id="err" role="alert"></p>')
 let active=t.status==='已接手'
 return top+'<h2>'+t.status+'　'+E(t.id)+'</h2><div class="note">'+E(t.text)+'</div>'+t.chat.map(m=>'<div class="'+(m.desk?'reply':'user')+'">'+(m.desk?'顧問　':'民眾　')+E(m.text)+'</div>').join('')+(desk&&!active?B('認領案件','claim()','primary'):'')+(active?'<textarea id="answer" maxlength="500" aria-label="輸入回覆" placeholder="輸入回覆或約定回訪時間"></textarea>'+B('送出回覆','respond('+desk+')','primary'):'')+(!desk?B('撤回並刪除紀錄','localStorage.removeItem(key);draft="";render()')+A('記錄回訪日','track'):'')}
function sendTicket(){if(!$('consent').checked||!$('summary').value.trim()){$('err').textContent='請填寫摘要並確認同意。';return}put({id:'L'+Date.now().toString().slice(-6),text:$('summary').value,status:'等待接手',chat:[]});render()}
function claim(){let t=ticket();if(t){t.status='已接手';put(t)}render()}
function respond(desk){let t=ticket();if(t&&$('answer').value.trim()){t.chat.push({desk,text:$('answer').value.trim()});put(t)}render()}
window.addEventListener('storage',e=>{if(e.key===key&&['desk','human'].includes(page)){let a=$('answer')?.value;render();if(a&&$('answer'))$('answer').value=a}})
function track(){settle();let d=plans[current]||{items:{},extra:[],stage:0,reminder:''},summary=overview(),tips=['向受理窗口確認應備文件。','保留收件憑證，詢問下次查詢時間。','先看通知上的期限，來不及請立即詢問承辦人。','確認是否還需資料，等待期間生活困難可撥 1957。','確認給付期間、方式與下次複查日。','保存送達日期，儘快向承辦人或法扶確認理由與救濟期限。','暫停前確認是否有補件期限。']
 return summary+picker()+journey(d.stage)+'<p>自行記錄，未連線政府。交接紀錄另存於本機。</p><label>目前狀態　<select aria-label="申請階段" onchange="plan().stage=this.selectedIndex;render()">'+options(stages,stages[d.stage])+'</select></label><div class="reply">'+tips[d.stage]+'</div>'+A('備文件','docs')+A('看公文','letter')+A('找真人','human')+'<h2>還需要處理</h2>'+entries().filter(x=>d.items[x]===2).map(x=>'<p>受阻　'+x.split('｜')[0]+'</p>').join('')+d.extra.map((x,i)=>'<p>'+E(x)+' '+B('完成','plan().extra.splice('+i+',1);render()')+'</p>').join('')+'<input maxlength="500" id="todo" aria-label="新增待辦" placeholder="例：打給承辦人">'+B('加入待辦',"if($('todo').value.trim()){plan().extra.push($('todo').value.trim());render()}")+'<h2>下一次確認日</h2><input type="date" aria-label="回訪日期" value="'+d.reminder+'" onchange="plan().reminder=this.value;render()">'+(d.reminder?B('下載日曆事件','calendar()','primary'):'')+B('列印','print()')+'<p><small>請匯入行事曆並自行確認提醒設定，不會傳送 LINE 訊息。</small>'+(d.stage===5?card(pick('legal')):'')+'</p>'}
function calendar(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Grace Path//TW//ZH','BEGIN:VEVENT','UID:'+Date.now()+'@grace-path.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART;VALUE=DATE:'+plan().reminder.replaceAll('-',''),'SUMMARY:確認一件待辦','END:VEVENT','END:VCALENDAR',''].join('\r\n')],{type:'text/calendar'}));a.download='回訪.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function monitor(){return '<h1>資料從哪裡來？</h1><p>本版收錄 '+resources.length+' 項，來自 '+new Set(resources.map(r=>r.url)).size+' 個公開頁面。只整理部分服務。i-Fare 與福利通為外部索引，沒有複製整站資料。</p><p>最近一次程式巡檢　'+E(audit.date.replace('T',' '))+'<br>巡檢只檢查網頁變化，不能證明政策仍有效。超過 30 天未複核、過期或偵測到異動，暫停推薦並保留原始連結。</p>'+Object.entries(audit.sources).map(([url,s])=>'<article><small>'+E(s.state)+'</small><br><a href="'+E(url)+'" target="_blank" rel="noreferrer">'+E(s.title||resources.find(r=>r.url===url)?.name||url)+'</a></article>').join('')}
if(online)fetch('/config').then(r=>r.json()).then(x=>{model=x.model;$('mode').textContent=x.agent?'本機 AI · 試用中':'本機規則模式'}).catch(()=>{})
window.addEventListener('hashchange',render);render()
if(online)api('status').then(status=>{
 if(status.provider&&!accountState&&!$('account').open){
   accountState=status
   if(page==='track')render()
 }
}).catch(()=>{})
