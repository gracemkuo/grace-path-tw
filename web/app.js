const $=x=>document.getElementById(x),E=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;"),B=(t,a,c='')=>'<button class="'+c+'" onclick="'+E(a)+'">'+E(t)+'</button>',A=(t,x,c='')=>'<a class="btn '+c+'" href="#'+x+'">'+t+'</a>',pick=id=>resources.find(r=>r.id===id),options=(xs,v)=>xs.map(x=>'<option '+(v===x?'selected':'')+'>'+E(x)+'</option>').join(''),online=location.protocol==='http:',pages={home:'說說近況',find:'查資源',track:'我的申請',letter:'看公文',human:'找真人'}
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
function clearAll(){
 if(!confirm('清除這個瀏覽器的申請進度、對話及交接紀錄？已存入帳號的進度仍會保留。'))return
 try{localStorage.removeItem(deviceKey);localStorage.removeItem(key)}
 catch{alert('無法確認是否已清除，請檢查瀏覽器的網站資料。')}
 location.replace(location.pathname+'#home');location.reload()
}
function go(n){if(location.hash==='#'+n)render();else location.hash=n}
function render(){
 if(pendingRequest){version++;pendingRequest=false}
 const prev=page,active=document.activeElement,fid=active&&active.id,sel=active&&'selectionStart' in active?[active.selectionStart,active.selectionEnd]:null,y=window.scrollY||0
 page=location.hash.slice(1)||'home';if(page==='docs')page='track';if(!Object.hasOwn(pages,page)&&!['desk','audit'].includes(page))page='home'
 if(prev==='letter'&&page!=='letter')clearPhoto()
 const same=prev===page
 $('menu').innerHTML=Object.entries(pages).map(([id,title])=>'<a class="'+(id===page?'on':'')+'" href="#'+id+'">'+title+'</a>').join('')
 $('screen').className=page+(same?'':' page-in')
 $('screen').innerHTML=({home,find,letter:notice,human:()=>handoff(false),desk:()=>handoff(true),track,audit:monitor})[page]()
 if(page==='find')filterList();if(page==='letter'&&noticeMode==='text'&&noticeRead&&letter)parseNotice()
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
 if(doc)out+=A('看不懂通知？從這裡開始','letter','primary')
 if(/失聯|拿不到|無法取得/.test(s))out+='<p>若聯絡親人有風險，請先保護自己。可以請承辦人說明能否查調，或如何陳述難以取得證明的原因。</p>'
 if(!risk&&!urgent){
 turn=area==='未確認'&&!facts.place?'place':area==='其他縣市'&&!facts.county?'county':topics.includes('work')&&!facts.job?'job':topics.includes('child')&&!facts.age?'age':'next'
 let follow={place:'你目前住在哪個縣市？',county:'戶籍在哪個縣市？各地加碼多半看戶籍。',job:'離職時，公司有給你離職證明嗎？',age:'孩子目前幾歲？',next:'可以先核對文件，或請真人協助判斷。'}[turn]
 if(facts.job==='no'&&rr.some(r=>r.id==='work'))out+='<p>拿不到離職證明時，可以問公立就業服務機構，能否經同意改以書面說明原因。</p>'+B('加入失業給付清單',"selectPlan('work')")
 if(rr.length)out+='<small>依照你提到的情況，先查 '+[...new Set(rr.slice(0,3).map(r=>r.name))].join('、')+'。</small>'
 if(turn==='job')out+=B('有',"ask('有')")+B('沒有',"ask('沒有')")
 if(turn!=='next'&&rr.length)out+=B('跳過',"ask('跳過')")
 out+='<p>'+(rr.length?'這些是可以先問的方向，還要由承辦單位確認。'+follow:doc?'先看看信上有沒有期限。':'我還不確定該找哪一種協助。可以說說目前最急的困難，或撥 1957 詢問（每天 8 時到 22 時）。')+'</p>'
 if(turn==='place')out+=B('住臺北市',"ask('我住臺北市')")+B('其他縣市',"ask('其他縣市')");else if(turn==='county')out+=counties.slice(1).map(c=>B(c,"ask('我住"+c+"')")).join('');else out+='<small>目前地區　'+area+'</small>'
 }
 if(!risk&&!urgent){
  ctx=ctx.map(line=>line.replace(/<!--choices-->.*?<!--endchoices-->/gs,''))
  out+='<!--choices-->'+suggestionsFor(rr)+'<!--endchoices-->'
 }
 ctx.push('<div class="user">'+E(s)+'</div><div class="reply">'+out+' '+A('找真人','human')+'</div>')
 if(!risk&&rr.length)ctx.push('<details><summary>可能相關的服務（'+rr.length+'）</summary>'+rr.slice(0,4).map(card).join('')+(rr.length>4?'<details><summary>更多方向</summary>'+rr.slice(4).map(card).join('')+'</details>':'')+'</details>')
 ctx.push('<small>'+(used?'本機模型與規則':'本機規則')+'　已比對來源清單，沒有替你送件。</small>')
 render();document.querySelectorAll('.user')[document.querySelectorAll('.user').length-1].scrollIntoView()
}
function card(r){
 let old=expired(r)
 return '<article class="resource-card"><small>'+r.scope+' ／ '+r.provider+' ／ '+r.type+'</small><h3>'+r.name+'</h3><p>'+(old?'已截止或待重新確認，請先查原始頁面。':(r.start&&Date.now()<Date.parse(r.start)?'<b>尚未開始，'+r.start.slice(0,16).replace('T',' ')+' 起。</b><br>':'')+'<b>誰可以問</b>　'+r.who+'<br><b>金額或內容</b>　'+r.amount+'<br><b>下一步</b>　'+r.action)+'</p>'+(r.phone&&!old?'<a class="btn primary" href="tel:'+r.phone+'">'+r.phone+'</a>':'')+(canPrepare(r)&&!old?B(plans[r.id]?'查看我的申請':'加入我的申請',"selectPlan('"+r.id+"')"):'')+quickAsk(r)+'<small><a target="_blank" rel="noreferrer" href="'+r.url+'">查看來源 ↗</a>　查閱 '+r.checked+(r.until?'　到期 '+r.until.slice(0,16).replace('T',' '):'')+'<br>'+(r.level==='F'?'已核對來源頁內容，仍以受理單位審核為準。':'重點摘自來源簡介，申請前請再核對金額與條件。')+'</small></article>'
}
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
function picker(showAdd=false){
 const rows=preparable()
 return '<div class="picker"><label>縣市<select id="pick-scope" aria-label="縣市" onchange="scope=this.value;updatePicker()">'+options(['全部地區','僅全臺',...counties],scope)+'</select></label><label>對象<select id="pick-group" aria-label="對象" onchange="group=this.value;updatePicker()">'+options(groups.filter(g=>g!=='社福中心'),group)+'</select></label><label>項目（'+rows.length+'）<select id="pick-item" aria-label="選擇申請項目">'+[...new Set(rows.map(r=>r.scope))].map(s=>'<optgroup label="'+s+'">'+rows.filter(r=>r.scope===s).map(r=>'<option value="'+r.id+'" '+(r.id===current?'selected':'')+'>'+r.name+'</option>').join('')+'</optgroup>').join('')+'</select></label>'+(!rows.length?'<p>請換個地區或對象。</p>':showAdd?B('加入我的申請',"selectPlan($('pick-item').value)",'primary') :'')+'</div>'}
function updatePicker(){
 if(page!=='track'){
  $('analysis').querySelector('.picker').outerHTML=picker()
  return
 }
 $('new-plan').querySelector('.picker').outerHTML=picker(true)
}
let noticeMode='',noticeRead=false,paperTopic=''
const topicsOnPaper={
 missing:['補件、補正、補送','可能要再交資料。先找「請於」後面的日期和「檢附」後面的文件。','我收到補件通知，想確認要補哪些文件、各要幾份？最晚哪一天交？可以怎麼送？'],
 denied:['不予核准、駁回、未通過','先留好通知和信封，記下收到的日期，儘快聯絡承辦人。','我收到未通過的通知，看不懂原因。可以說明是哪一項不符合嗎？如果想再請人確認，要怎麼辦、最晚哪天提出？'],
 other:['都找不到，或看不懂','先找信上方的發文單位，或最後一頁的承辦人和電話。','我收到一封通知，但看不懂。請問這封信要我做什麼？有沒有期限？可以一步一步告訴我嗎？']
}
function noticeChoice(mode,title,hint){
 return B(title,'startNotice('+JSON.stringify(mode)+')').replace('</button>','<small>'+E(hint)+'</small></button>')
}
function notice(){
 const menu='<h1>收到通知，看不懂怎麼辦？</h1><p>選一個方便的方式開始。</p>'
 if(!noticeMode)return menu+photoChoices()+'<div class="notice-choices">'+
  noticeChoice('paper','我想自己看信上的字','對照信上的幾個字，不用打字')+
  noticeChoice('text','我可以貼上或輸入文字','只要一兩句，幫你找日期和文件')+
  noticeChoice('call','我想直接打電話問','準備一段可以照著念的話')+
  '</div>'+B('先看一次示範',"startNotice('example')",'demo-link')
 const back=B('‹ 換個方式',"startNotice('')",'demo-link')
 let body=''
 if(noticeMode==='photo')body=scanPanel()
 else if(noticeMode==='paper'){
  const row=topicsOnPaper[paperTopic]
  body='<h2>信上有看到哪些字？</h2><p>看「主旨」或「說明」，點一下最像的選項。</p>'+
   Object.entries(topicsOnPaper).map(([key,[label]])=>B(label,"paperTopic='"+key+"';render();revealNotice('paper-help')",paperTopic===key?'primary':'')).join('')+
   '<div id="paper-help" tabindex="-1">'+(row?'<p>'+row[1]+'</p>'+callGuide('您好，'+row[2]):'')+'</div>'
 }else if(noticeMode==='call'){
  body='<h2>拿著通知，照下面這段念</h2><p>先找信上的承辦人電話。找不到電話，可以打 1957 問該找哪個單位。</p>'+callGuide('您好，'+topicsOnPaper.other[2])
 }else if(noticeMode==='example'){
  body='<h2>示範：收到補件通知</h2><p>假設信上寫著</p><blockquote>'+E(sample)+'</blockquote>'+
  '<p><b>要做什麼？</b>　確認要不要補交薪資證明和學生證影本。</p><p><b>哪天以前？</b>　信上寫民國 116 年 3 月 15 日前。實際期限請問承辦人。</p>'+
  B('換我試試看',"startNotice('text')",'primary')+B('我只有紙本',"startNotice('paper')")
 }else{
  body='<h2>找出信上要你做的事</h2><p>找「請於」或「補件」附近的一兩句，打字或貼在下面。請略過姓名、證號、地址和案號。</p>'+
   '<small>文字只在這個瀏覽器裡處理。手機上可先長按文字選「複製」，再長按下方空格選「貼上」。</small>'+
   '<textarea id="raw" rows="3" maxlength="6000" aria-label="通知上的文字" placeholder="例如，請於 3 月 15 日前補交收入證明。" oninput="editNotice(this.value)">'+E(letter)+'</textarea>'+
   B('幫我找重點','readNoticeText()','primary')+B('清空文字','editNotice("");$("raw").value="";$("raw").focus()')+
   '<div id="analysis" tabindex="-1" aria-live="polite"></div>'
 }
 return back+'<div class="notice-step" tabindex="-1" id="notice-step">'+body+'</div>'
}
function startNotice(mode){
 clearPhoto();noticeMode=mode;paperTopic='';render()
 revealNotice(mode?'notice-step':'screen')
}
function revealNotice(id){
 const el=$(id)
 el.focus({preventScroll:true})
 el.scrollIntoView({block:'nearest'})
}
function editNotice(value){
 letter=value;noticeRead=false;$('analysis').innerHTML=''
 if(!value&&$('ocrmsg'))$('ocrmsg').textContent='請對照照片重新輸入。'
}
function readNoticeText(){
 if(!letter.trim()){
  $('analysis').innerHTML='<p>先在上面輸入一句話，或選「我只有紙本」。</p>'+B('我只有紙本',"startNotice('paper')")
  $('raw').focus();return
 }
 noticeRead=true;parseNotice()
 $('analysis').focus({preventScroll:true});$('analysis').scrollIntoView({block:'start'})
}
function showNoticeResult({bad,ok,names,needed,dates,due,contact}){
 const question=bad?topicsOnPaper.denied[2]:ok?'我收到補件通知。'+(names.length?'信上提到「'+names.join('、')+'」，請問哪些要交？':'請問要補哪些文件？')+'最晚哪一天交？可以怎麼送？':topicsOnPaper.other[2]
 $('analysis').innerHTML='<h2>接下來怎麼做？</h2><p>'+(bad?'這可能是未通過或要求返還的通知。請保留原件、記下收到的日期，儘快向承辦人或法扶確認原因和救濟期限。':ok?'可能要補交資料。先向承辦人確認要交哪些、各幾份。':'只看這段還無法安全判讀，先打電話問清楚，不要急著交文件。')+'</p>'+
 (fromPhoto?'<div class="note">'+(uncertainScan?'照片有些模糊，請重新拍攝或對照原文。':'這是照片辨識結果，可能讀錯字。請對照原件，並向承辦人確認。')+'</div>':'')+
 '<div class="notice-facts"><h3>可能要補什麼？</h3>'+(needed.length?'<ul>'+needed.map(n=>'<li>'+E(n)+'</li>').join('')+'</ul>':'<p>沒有把握，請先詢問承辦人。</p>')+
 '<h3>可能的補件期限</h3><p>'+(due?E(due)+(/內$/.test(due)?'（請確認從哪天起算）':'（請對照原件）'):'無法確定，請儘快向承辦人確認。')+'</p></div>'+
 (names.length!==needed.length?'<p>信裡提到的文件（未必都要交）　'+E(names.join('、'))+'</p>':'')+
 (dates.some(d=>d!==due)?'<p>其他日期線索　'+E(dates.filter(d=>d!==due).join('、'))+'，不一定是截止日。</p>':'')+
 '<p><b>可以找誰</b>　'+E(contact.join('、')||'找信上的承辦人或發文單位')+'</p>'+callGuide('您好，'+question)+
 '<details class="bundle"><summary>把這件事加到「我的申請」</summary><p>選擇這封信是問哪一項申請，再確認要做的事。請不要填個資。</p>'+picker()+
 '<label>要做的事<textarea maxlength="500" id="newtask">'+E(preview)+'</textarea></label>'+B('確認加入待辦','addNoticeTask()','primary')+'</details>'+(bad?card(pick('legal')):'')
}
function addNoticeTask(){
 const text=$('newtask').value.trim()
 if(!text)return $('newtask').focus()
 const id=$('pick-item').value
 if(!pick(id))return alert('請先選擇申請項目。')
 if(plans[id]?.extra.length>=50)return alert('請先完成部分待辦。')
 current=id
 plan().extra.push(text);saveDevice();go('track')
}
const sample='請於民國116年3月15日前補送薪資證明及學生證影本，供審查。承辦人：範例窗口。'
// Only the engine and model are fetched. No photo or OCR text leaves the page.
let scanJob=null,fromPhoto=false,uncertainScan=false
function stopScan(){
 if(!scanJob)return
 scanJob.cancelled=true
 clearTimeout(scanJob.timer)
 scanJob.worker?.terminate()
 scanJob=null
}
function photoChoices(){
 return '<div class="photo-actions">'+
 B('拍照讀公文','document.getElementById("camera").click()','primary')+
 B('選擇公文照片','document.getElementById("album").click()')+
 '<input hidden id="camera" type="file" accept="image/*" capture="environment" onchange="readPhoto(this.files[0])">'+
 '<input hidden id="album" type="file" accept="image/*" onchange="readPhoto(this.files[0])"></div>'+
 '<small>一次拍一頁，對準整張紙，避開反光。小路會自動找補件和期限。照片只在這台裝置辨識，不會上傳。</small>'
}
function scanPanel(){
 return '<h2>小路幫你讀這一頁</h2><p id="ocrmsg" role="status">正在準備繁體中文辨識，第一次可能需要一點時間。</p>'+
 '<img id="pic" alt="本次選取的公文照片" hidden>'+
 B('清除照片與文字','startNotice("")')+
 '<div id="analysis" tabindex="-1" aria-live="polite"></div>'+
 '<details id="proof" hidden><summary>對照照片，修改讀錯的字</summary><textarea id="raw" aria-label="辨識文字" rows="7" oninput="editNotice(this.value)"></textarea>'+
 B('重新找重點','uncertainScan=false;readNoticeText()','primary')+'</details>'
}
function scanError(job){
 if(job!==scanJob)return
 stopScan()
 $('ocrmsg').textContent='這一頁沒有讀清楚。請確認網路連線，靠近一點重拍，或改用清晰的 JPG、PNG 照片。'
 $('analysis').innerHTML=B('重新拍照或選照片','startNotice("")','primary')+B('照著信上的字找','startNotice("paper")')+B('直接打電話問','startNotice("call")')
}
function loadReader(){
 if(window.Tesseract)return Promise.resolve()
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script')
  script.src='ocr/tesseract.min.js'
  script.onload=resolve;script.onerror=reject
  document.head.appendChild(script)
 })
}
async function readPhoto(file){
 if(!file)return
 stopScan()
 noticeMode='photo';fromPhoto=true;noticeRead=false;uncertainScan=false;letter=''
 render();revealNotice('notice-step')
 const job=scanJob={cancelled:false}
 job.timer=setTimeout(()=>scanError(job),100000)
 const msg=$('ocrmsg')
 try{
  const pic=$('pic'),url=URL.createObjectURL(file)
  const canvas=document.createElement('canvas')
  try{
   pic.src=url;await pic.decode()
   if(job.cancelled)return
   const scale=Math.min(1,2400/Math.max(pic.naturalWidth,pic.naturalHeight))
   canvas.width=Math.round(pic.naturalWidth*scale);canvas.height=Math.round(pic.naturalHeight*scale)
   const ctx=canvas.getContext('2d')
   ctx.fillStyle='white';ctx.fillRect(0,0,canvas.width,canvas.height)
   ctx.drawImage(pic,0,0,canvas.width,canvas.height)
   pic.src=canvas.toDataURL('image/jpeg',.88);pic.hidden=false
  }finally{URL.revokeObjectURL(url)}
  await loadReader()
  if(job.cancelled)return
  const root=new URL('ocr/',document.baseURI).href
  const worker=await Tesseract.createWorker('chi_tra',1,{
   workerPath:root+'worker.min.js',workerBlobURL:false,corePath:root,langPath:root.slice(0,-1),
   errorHandler:()=>scanError(job),
   logger:m=>{if(!job.cancelled&&m.status==='recognizing text')msg.textContent='小路正在讀這一頁… '+Math.round(m.progress*100)+'%'}
  })
  if(job.cancelled){worker.terminate();return}
  job.worker=worker
  const {data}=await worker.recognize(canvas)
  if(job.cancelled)return
  if(!data.text||data.text.replace(/\s/g,'').length<5)throw Error()
  uncertainScan=data.confidence<55
  letter=$('raw').value=data.text.trim()
  $('proof').hidden=false
  msg.textContent='請對照照片確認文件、日期和「免附」等字眼。'
  stopScan()
  readNoticeText()
 }catch{scanError(job)}
}
window.addEventListener('pagehide',()=>{if(fromPhoto){clearPhoto();if(page==='letter')render()}})
function clearPhoto(){
 stopScan()
 if(fromPhoto){letter='';preview='';noticeMode='';noticeRead=false;fromPhoto=false;uncertainScan=false}
}
function noticeFacts(text){
 const x=text.normalize('NFKC').replace(/\s/g,'')
 const bad=/駁回|不予|未核准|未通過|不符|撤銷|訴願|追繳/.test(x)
 const request=/補件|補送|補正|補交|補附|補齊|補繳|檢附|補提|補辦/
 const neg=/免予|免附|免交|免補|免繳|免提供|無需補正|無須|毋須|不必|不需|不用|不須|不再|已補|勿|不得|無需|無庸|不予/
 const ok=!bad&&!uncertainScan&&request.test(x)&&!neg.test(x)
 const docs=/薪資證明|薪資單|收入證明|所得清單|財產清單|戶口名簿|戶籍謄本|離職證明(?:書)?|身[分份]證(?:明)?|租賃契約(?:書)?|租約|學生證|存摺(?:封面)?|診斷證明(?:書)?|醫療收據|醫療費用收據|在學證明|申請表|委託書|身心障礙證明|繳費證明|工作證明|切結書|出生證明(?:書)?/g
 const dates=[],due=[],names=[],needed=[]
 let listing=false
 const datePattern=/(?:民國)?\d{2,4}[年.\/-]\d{1,2}[月.\/-]\d{1,2}日?|\d{1,2}月\d{1,2}日|(?:送達|文到|收受|收到|收文)(?:通知|本函|本通知|公文)?(?:之)?(?:次日|翌日|當日|之日|日)?(?:起|後)?[一二三四五六七八九十百零〇兩\d]+(?:個工作天|個工作日|工作天|工作日|天|日)內/g
 for(const part of x.split(/[。；;！？]/)){
  const files=part.match(docs)||[]
  names.push(...files)
  const numbered=/^(?:[一二三四五六七八九十百零〇兩\d]+[、.．:]|\([一二三四五六七八九十\d]+\))/.test(part)
  if(ok&&(request.test(part)||(listing&&numbered)))needed.push(...files)
  listing=(listing&&numbered)||(request.test(part)&&/下列|以下|如下|文件[:：]$/.test(part))
  for(const hit of part.matchAll(datePattern)){
   const date=hit[0],before=part.slice(0,hit.index),after=part.slice(hit.index+date.length)
   dates.push(date)
   if(ok&&(request.test(part)||/期限|截止/.test(part))&&!/(發文日期|核定日期|申請日期|出生日期)[:：]?$/.test(before)&&
      (/內$/.test(date)||/^(?:以前|前|為止|止)/.test(after)||/(補件期限|補正期限|截止日期|期限至|最遲於)[:：]?$/.test(before)))due.push(date)
  }
 }
 const unique=a=>[...new Set(a)]
 const candidates=unique(due).filter(d=>{
  if(/內$/.test(d))return true
  const parts=d.match(/\d+/g).map(Number),day=parts.pop(),month=parts.pop()
  return month>=1&&month<=12&&day>=1&&day<=[31,29,31,30,31,30,31,31,30,31,30,31][month-1]
 })
 return {bad,ok,names:unique(names),needed:unique(needed),dates:unique(dates),due:candidates.length===1&&unique(due).length===1?candidates[0]:'',
 contact:x.match(/(?:承辦人|聯絡人|電話|聯絡方式).{1,28}?(?=。|，|$)/g)||[]}
}
function parseNotice(){
 const result=noticeFacts(letter)
 preview=result.needed.length?'向承辦人核對補件項目、期限及送件方式：'+result.needed.join('、'):'向原承辦人確認通知內容及期限'
 showNoticeResult(result)
}
function handoff(desk){let t=ticket(),top='<h1>'+(desk?'公益顧問工作台':'找真人公益顧問')+'</h1><div class="note">本機演練，沒有外部人員在線。請用同一瀏覽器開兩個分頁扮演雙方。交接文字會留在此瀏覽器，試用後請清除。'+(desk?'':'<br><a target="_blank" href="#desk">開啟顧問工作台 ↗</a>')+'</div>'
 if(!desk)top+='<p>需要實際協助可直接撥 <a href="tel:1957">1957</a>，或聯絡原通知上的承辦人。</p>'+B('找各區社工',"searchFor('社工')")+B('查法扶',"searchFor('法扶')")
 if(!t)return top+(desk?'<p>目前沒有待接案件。</p>':'<h2>交接前先確認</h2><p>只分享下方內容。請勿提供姓名、身分證、住址、電話或帳號。</p><textarea id="summary" rows="5" maxlength="450" aria-label="交接摘要">'+E(draft||'我想了解'+(topics.map(id=>pick(id)?.name).filter(Boolean).slice(0,3).join('、')||'可以申請哪些資源')+'，請陪我確認下一步。')+'</textarea><label><input id="consent" type="checkbox">我同意把這段虛構摘要交給本機模擬顧問</label>'+B('建立交接','sendTicket()','primary')+'<p id="err" role="alert"></p>')
 let active=t.status==='已接手'
 return top+'<h2>'+t.status+'　'+E(t.id)+'</h2><div class="note">'+E(t.text)+'</div>'+t.chat.map(m=>'<div class="'+(m.desk?'reply':'user')+'">'+(m.desk?'顧問　':'民眾　')+E(m.text)+'</div>').join('')+(desk&&!active?B('認領案件','claim()','primary'):'')+(active?'<textarea id="answer" maxlength="500" aria-label="輸入回覆" placeholder="輸入回覆或約定回訪時間"></textarea>'+B('送出回覆','respond('+desk+')','primary'):'')+(!desk?B('撤回並刪除紀錄','localStorage.removeItem(key);draft="";render()')+A('記錄回訪日','track'):'')}
function sendTicket(){if(!$('consent').checked||!$('summary').value.trim()){$('err').textContent='請填寫摘要並確認同意。';return}put({id:'L'+Date.now().toString().slice(-6),text:$('summary').value,status:'等待接手',chat:[]});render()}
function claim(){let t=ticket();if(t){t.status='已接手';put(t)}render()}
function respond(desk){let t=ticket();if(t&&$('answer').value.trim()){t.chat.push({desk,text:$('answer').value.trim()});put(t)}render()}
window.addEventListener('storage',e=>{if(e.key===key&&['desk','human'].includes(page)){let a=$('answer')?.value;render();if(a&&$('answer'))$('answer').value=a}})
function calendar(){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Grace Path//TW//ZH','BEGIN:VEVENT','UID:'+Date.now()+'@grace-path.local','DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z','DTSTART;VALUE=DATE:'+plan().reminder.replaceAll('-',''),'SUMMARY:確認一件待辦','END:VEVENT','END:VCALENDAR',''].join('\r\n')],{type:'text/calendar'}));a.download='回訪.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
function monitor(){return '<h1>資料從哪裡來？</h1><p>本版收錄 '+resources.length+' 項，來自 '+new Set(resources.map(r=>r.url)).size+' 個公開頁面。只整理部分服務。</p><p>最近一次程式巡檢　'+E(audit.date.replace('T',' '))+'<br>巡檢只檢查網頁變化，不能證明政策仍有效。超過 30 天未複核、過期或偵測到異動，暫停推薦並保留原始連結。</p>'+Object.entries(audit.sources).map(([url,s])=>'<article><small>'+E(s.state)+'</small><br><a href="'+E(url)+'" target="_blank" rel="noreferrer">'+E(s.title||resources.find(r=>r.url===url)?.name||url)+'</a></article>').join('')}
if(online)fetch('/config').then(r=>r.json()).then(x=>{model=x.model;$('mode').textContent=x.agent?'本機 AI · 試用中':'本機規則模式'}).catch(()=>{})
window.addEventListener('hashchange',render);render()
if(online)api('status').then(status=>{
 if(status.provider&&!accountState&&!$('account').open){
   accountState=status
   if(page==='track')render()
 }
}).catch(()=>{})
