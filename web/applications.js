// Each action carries the application ID, even when several cards are open.
const titleOf=x=>x.split('｜')[0]
function entries(id=current){
 const a=[...itemsFor(id)]
 if(['low','mid'].includes(id))conditional.forEach((x,i)=>{if(flags[i+1])a.push(x)})
 return [...new Set(a)]
}
function availableItems(id){
 if(expired(pick(id))||(['low','mid'].includes(id)&&!flags[0]))return []
 return entries(id)
}
function opening(id){
 if(id==='lownat')return '您好，我想問低收入戶或中低收入戶怎麼申請。'
 return '您好，我想申請'+pick(id).name.replace('（各縣市）','')+'。'
}
function scriptFor(x,id=current){
 const name=titleOf(x).replace('（待確認）','')
 const prompts=[
  [/親屬|家庭狀況/,'如果聯絡家人不安全，可以請社工協助，或由機關查調嗎？'],
  [/離職/,'如果公司沒辦法開證明，可以改用書面說明嗎？要向誰申請？'],
  [/收入|所得/,'如果沒有固定薪資單，可以用哪些資料說明收入？'],
  [/存摺|帳戶/,'可以用銀行提供的帳戶資料代替嗎？帳戶要用誰的名字？'],
  [/診斷|收據/,'可以向醫院補申請嗎？需要正本還是影本？'],
  [/租約/,'可以用其他資料說明租屋情況嗎？'],
  [/在學/,'可以用學生證影本代替嗎？'],
  [/申請表/,'可以請您告訴我去哪裡領表，或請人協助填寫嗎？']
 ]
 const ask=prompts.find(([pattern])=>pattern.test(name))?.[1]||'可以請機關查調，或用其他資料代替嗎？'
 return opening(id)+'我現在拿不到'+name+'。'+ask+' 如果要補件，最晚哪一天交？要交到哪裡？'
}
function callGuide(text){
 return '<div class="call-guide"><strong>不知道怎麼開口？可以這樣問</strong><p>'+E(text)+'</p>'+
 B('複製這段話','copyGuide(this)','primary')+'<a class="btn" href="tel:1957">撥打 1957</a>'+
 '<small role="status"></small><small>1957 提供福利諮詢，每天早上 8 點到晚上 10 點。補件期限請向承辦人確認。</small></div>'
}
async function copyGuide(btn){
 const p=btn.parentElement.querySelector('p'),msg=btn.parentElement.querySelector('[role=status]')
 try{await navigator.clipboard.writeText(p.textContent);msg.textContent='已複製，可以貼給承辦人。'}
 catch{
  msg.textContent='請長按上方文字或按 Ctrl+C 複製。'
  const range=document.createRange();range.selectNodeContents(p)
  const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range)
 }
}
function quickAsk(r){
 return '<details class="quick-ask"><summary>我該怎麼問？</summary>'+callGuide((r.id==='lownat'?opening(r.id):'您好，我想了解'+r.name+'。')+'請問我該找誰？第一步要做什麼、要帶哪些資料？')+'</details>'
}
function selectPlan(id){addPlans([id])}
function addPlans(ids){
 const valid=ids.filter(id=>pick(id)&&canPrepare(pick(id))&&!expired(pick(id)))
 if(!valid.length)return
 for(const id of valid){current=id;plan()}
 current=chosen=valid[0]
 saveDevice()
 if(page==='track'){
  const drafts=[...document.querySelectorAll('.case-todo')].map(el=>[el.id,el.value])
  render()
  for(const [id,value] of drafts)if($(id))$(id).value=value
  ;$('case-'+current)?.scrollIntoView({block:'start'})
 }
 else go('track')
}
function suggestionsFor(rows){
 const options=[...new Set(rows)].filter(r=>canPrepare(r)&&!expired(r))
 if(!options.length)return ''
 return '<div class="choose-plans"><h3>想先了解哪幾項？</h3><small>可以複選。只幫你整理，不會送件。</small>'+
 options.map(r=>'<label><input type="checkbox" value="'+E(r.id)+'">'+E(r.name)+' · '+E(r.scope)+'</label>').join('')+
 B('幫我整理到我的申請','collectPlans(this)','primary')+'<small role="status"></small></div>'
}
function collectPlans(btn){
 const ids=[...btn.parentElement.querySelectorAll('input:checked')].map(el=>el.value)
 if(!ids.length){btn.nextElementSibling.textContent='請先勾選想了解的項目。';return}
 for(const id of ids)if(suggestion[id])acceptPlan(id,false)
 addPlans(ids)
}
function docRow(id,x,i){
 const value=plans[id]?.items[x],blocked=value===2,k=id+'-'+i
 const action='mark('+i+',',arg=',\''+id+'\')'
 return '<article class="doc-item" id="doc-'+k+'"><label><input id="check-'+k+'" type="checkbox" '+(value===1?'checked':'')+' onchange="'+action+'this.checked?1:0'+arg+'"><b>'+E(titleOf(x))+'</b></label><p>'+E(x.split('｜')[1])+'</p>'+
 (blocked?'<strong class="stuck">需要協助</strong>'+callGuide(scriptFor(x,id))+B('已備妥這份文件',action+'1'+arg)+B('稍後再問','later(this)','later')+
 B('取消求助標記',action+'0'+arg):B('我拿不到這份文件',action+'2'+arg))+'</article>'
}
function later(btn){
 const guide=btn.closest('article').querySelector('.call-guide')
 guide.hidden=!guide.hidden
 btn.textContent=guide.hidden?'再看一次問法':'稍後再問'
}
function docs(id){
 if(!id){settle();id=current}
 const r=pick(id),tel=r.phone||resources.find(x=>x.type==='窗口'&&x.scope===r.scope&&x.id.endsWith('win'))?.phone||'1957'
 let head='<h3 aria-label="'+E(r.name)+'準備文件">準備文件</h3><a target="_blank" rel="noreferrer" href="'+E(r.url)+'">主管機關說明 ↗</a>'
 if(expired(r))return head+'<p>資料待重新確認，請先查原始公告。</p>'+quickAsk(r)
 if(!lists[id])head+='<p><small>這是一般準備清單，還沒有逐項核對官方規定，未必每樣都要。可先打 <a href="tel:'+E(tel)+'">'+E(tel)+'</a> 確認。</small></p>'
 else head+='<p><small>請勾選已備妥的文件。實際要求請向受理單位確認。</small></p>'
 if(['low','mid'].includes(id)){
  head+=conditions.map((x,i)=>'<label><input type="checkbox" '+(flags[i]?'checked':'')+' onchange="flags['+i+']=this.checked;refreshCases(this.closest(\'details\').id)">'+x+'</label>').join('')
  if(!flags[0])return head+'<p>不確定受理地區時，請先詢問。</p>'+quickAsk(r)
 }
 return head+entries(id).map((x,i)=>docRow(id,x,i)).join('')
}
function mark(i,v,id=current){
 current=id
 const x=entries(id)[i]
 plan().items[x]=v
 refreshCases('doc-'+id+'-'+i)
 if(v===1)celebrate(i,id)
 if(v===2)$('doc-'+id+'-'+i)?.querySelector?.('.call-guide button')?.focus({preventScroll:true})
}
function refreshCases(anchor){
 saveDevice()
 if(page!=='track')return
 const top=$(anchor)?.getBoundingClientRect?.().top
 const focus=document.activeElement?.id
 const open=[...document.querySelectorAll('#screen details[open]')].map(el=>el.id)
 const selected=$('pick-item')?.value
 const drafts=[...document.querySelectorAll('.case-todo')].map(el=>[el.id,el.value])
 render()
 for(const el of document.querySelectorAll('#screen details'))el.open=open.includes(el.id)
 if(selected&&$('pick-item'))$('pick-item').value=selected
 for(const [id,value] of drafts)if($(id))$(id).value=value
 if(focus)$(focus)?.focus?.({preventScroll:true})
 if(top!=null&&$(anchor))window.scrollBy(0,$(anchor).getBoundingClientRect().top-top)
}
function sharedGroups(){
 const groups=new Map()
 for(const id of Object.keys(plans))for(const x of availableItems(id)){
  const name=titleOf(x).replace('（待確認）','')
  if(/申請表|其他證明|個別證明/.test(name))continue
  if(!groups.has(name))groups.set(name,[])
  groups.get(name).push({id,x})
 }
 return [...groups].filter(([,rows])=>rows.length>1)
}
function together(){
 const groups=sharedGroups()
 if(!groups.length)return ''
 return '<details class="bundle" id="together"><summary>一起準備的文件 · '+groups.length+' 種</summary><p>同名文件的格式、效期和正影本要求可能不同。確認符合各案要求後，再勾選要標為已備妥的申請。</p>'+
 groups.map(([name,rows],i)=>'<article id="shared-'+i+'"><b>'+E(name)+'</b>'+rows.map(({id,x},j)=>{
  const ready=plans[id].items[x]===1
  return '<label><input type="checkbox" value="'+j+'" '+(ready?'checked disabled':'')+'>'+E(pick(id).name)+(ready?'（已備妥）':plans[id].items[x]===2?'（需要協助）':'')+'</label>'
 }).join('')+(rows.every(({id,x})=>plans[id].items[x]===1)?'':B('確認勾選項目已備妥','shareReady('+i+',this)'))+'</article>').join('')+'</details>'
}
function shareReady(i,btn){
 const rows=sharedGroups()[i][1]
 const chosen=btn.parentElement.querySelectorAll('input:checked:not(:disabled)')
 if(!chosen.length){btn.textContent='請先勾選適用的申請';return}
 for(const el of chosen){const {id,x}=rows[el.value];plans[id].items[x]=1}
 refreshCases('shared-'+i)
}
function changeCase(id,update,anchor='case-'+id){
 current=id
 update(plans[id])
 refreshCases(anchor)
}
function addTodo(id){
 const field=$('todo-'+id),text=field.value.trim()
 if(!text)return field.focus()
 if(plans[id].extra.length>=50)return alert('待辦已滿，請先完成部分事項。')
 field.value=''
 changeCase(id,d=>d.extra.push(text),'tasks-'+id)
}
function removeCase(id){
 if(!confirm('移除「'+pick(id).name+'」和這筆進度？不會取消已向政府送出的申請。'))return
 delete plans[id]
 if(!plans.low&&!plans.mid)flags={}
 current=Object.keys(plans)[0]||usual();chosen=''
 saveDevice();render()
}
const nextSteps=['先確認要備哪些文件，再逐項打勾。','保留收件憑證，記下次查詢時間。','先看通知上的補件期限，來不及請儘快詢問承辦人。','向承辦人確認是否還需要資料。','確認給付期間、方式與下次複查日。','保存送達日期，儘快確認理由與救濟期限。','暫停前請先確認有沒有補件期限。']
function stageGuide(id,stage){
 const questions=['請問第一步要找誰？要帶哪些文件？','請問有收到我送的資料嗎？什麼時候方便再查進度？','請問還缺哪些資料？最晚哪天要交？如果來不及，可以怎麼辦？','請問目前審查到哪一步？還需要我提供資料嗎？','請問什麼時候開始給付？以後還需要再申請嗎？','請問沒有通過的原因是什麼？如果想再請人確認，有哪些方式和期限？','我想繼續辦理，請問需要重新申請嗎？']
 const intro=stage===0?opening(id):'您好，我想問一下'+pick(id).name.replace('（各縣市）','')+'的進度。'
 return '<details id="ask-'+id+'" class="quick-ask"><summary>這一步，我可以怎麼問？</summary>'+callGuide(intro+questions[stage])+'</details>'
}
function caseCard(id){
 const r=pick(id),d=plans[id],items=availableItems(id)
 const ready=items.filter(x=>d.items[x]===1).length,blocked=items.filter(x=>d.items[x]===2).length
 const arg="'"+id+"'"
 return '<details class="application" id="case-'+id+'" '+(current===id?'open':'')+'><summary>'+E(r.name)+
 '<span class="case-status">'+stages[d.stage]+(items.length?' · 已備 '+ready+' / '+items.length+' 項':'')+(blocked?' · '+blocked+' 項需要協助':'')+(d.extra.length?' · '+d.extra.length+' 件待辦':'')+'</span>'+
 (items.length?'<progress aria-label="文件準備進度" value="'+ready+'" max="'+items.length+'"></progress>':'')+'</summary>'+
 '<div class="case-body"><label>申請階段　<select id="stage-'+id+'" aria-label="申請階段" onchange="changeCase('+arg+',d=>d.stage=this.selectedIndex)">'+options(stages,stages[d.stage])+'</select></label>'+
 '<p>'+nextSteps[d.stage]+'</p>'+(items.length?stageGuide(id,d.stage):'')+(d.stage===5?card(pick('legal')):'')+
 '<div id="tasks-'+id+'">'+d.extra.map((x,i)=>'<p>'+E(x)+' '+B('完成','changeCase('+arg+',d=>d.extra.splice('+i+',1))')+'</p>').join('')+
 '<div class="todo-line"><input class="case-todo" maxlength="500" id="todo-'+id+'" aria-label="新增待辦" placeholder="打給承辦人（勿填個資）">'+B('加入待辦','addTodo('+arg+')')+'</div>'+
 '<label>下次確認日<input type="date" id="date-'+id+'" value="'+E(d.reminder)+'" onchange="changeCase('+arg+',d=>d.reminder=this.value)"></label>'+
 (d.reminder?B('下載日曆事件','current='+arg+';calendar()')+'<small>請匯入行事曆並自行設定提醒。</small>':'')+'</div>'+
 docs(id)+B('移除這筆申請','removeCase('+arg+')','remove-case')+'</div></details>'
}
function openItem(id,i){
 const el=$('case-'+id)
 el.open=true
 if(i!=null){
  const doc=$('doc-'+id+'-'+i)
  if(doc.querySelector('.call-guide').hidden)doc.querySelector('.later').click()
 }
 const target=i==null?el.querySelector('summary'):$('doc-'+id+'-'+i)
 target.scrollIntoView({block:'start'})
 target.querySelector('button')?.focus({preventScroll:true})
 if(i==null)target.focus({preventScroll:true})
}
function nextList(ids){
 const rows=[]
 for(const id of ids){
  const d=plans[id],name=pick(id).name
  const link=(text,i)=>B(E(text)+' · '+E(name),"openItem('"+id+"'"+(i==null?'':','+i)+')','jump')
  if(d.reminder)rows.push([d.reminder,link(d.reminder+' 確認進度')])
  if(d.stage===2)rows.push(['a',link('確認補件期限')])
  availableItems(id).forEach((x,i)=>{if(d.items[x]===2)rows.push(['b',link('怎麼問「'+titleOf(x)+'」',i)])})
  for(const todo of d.extra)rows.push(['c',link(todo)])
 }
 if(!rows.length)return ''
 const links=rows.sort(([a],[b])=>a.localeCompare(b)).map(row=>row[1])
 return '<div class="up-next"><h2>接下來要做的事</h2>'+links.slice(0,3).join('')+
 (links.length>3?'<details id="more-next"><summary>另有 '+(links.length-3)+' 項</summary>'+links.slice(3).join('')+'</details>':'')+'</div>'
}
function track(){
 const ids=Object.keys(plans)
 if(!ids.length)settle()
 else if(!plans[current])current=ids[0]
 return '<h1>我的申請</h1><p>'+(ids.length?'共 '+ids.length+' 件，點開就能備文件、記進度。':'先選想了解的項目，之後可以再加。')+'這裡只做紀錄，不會送件。</p>'+
 (savePanel===devicePanel&&ids.length&&!remember&&!onlyNow?'<p id="unsaved">這份清單還沒儲存。'+B('前往儲存',"$('device').scrollIntoView({block:'center'})",'demo-link')+'</p>':'')+
 nextList(ids)+ids.map(caseCard).join('')+together()+savePanel()+
 '<details class="bundle" id="new-plan" '+(!ids.length?'open':'')+'><summary>＋ 新增申請</summary>'+picker(true)+'</details>'+
 (ids.length?B('列印全部申請與文件','print()'):'')+
 (online&&ticket()?'<p>公益顧問　'+E(ticket().status)+' '+A('查看回覆','human')+'</p>':'')
}
function printCases(){
 if(page!=='track')return
 $('screen').insertAdjacentHTML('beforeend','<div id="paper"><h1>我的申請</h1><p>個人核對紀錄，實際文件請向受理單位確認。</p>'+
 Object.entries(plans).map(([id,d])=>'<h2>'+E(pick(id).name)+' · '+stages[d.stage]+'</h2>'+
 (d.reminder?'<p>下次確認日 '+E(d.reminder)+'</p>':'')+
 d.extra.map(t=>'<p>待辦　'+E(t)+'</p>').join('')+
 (availableItems(id).map(x=>'<p>'+['□ 未備','✓ 已備','需協助'][d.items[x]||0]+'　'+E(x)+(d.items[x]===2?'<br>'+E(scriptFor(x,id)):'')+'</p>').join('')||'<p>請先確認適用條件及最新公告。</p>')).join('')+'</div>')
}
window.addEventListener('beforeprint',printCases)
window.addEventListener('afterprint',()=>$('paper')?.remove())
const deviceKey='grace-path-plans-v1'
let onlyNow=false,remember=false,storageWarning=''
function restoreDevice(){
 try{
  const raw=localStorage.getItem(deviceKey)
  if(!raw)return
  const data=JSON.parse(raw)
  const clean={}
  for(const [id,d] of Object.entries(data.plans)){
   if(!pick(id)||!canPrepare(pick(id)))continue
   if(!Number.isInteger(d.stage)||!stages[d.stage]||!Array.isArray(d.extra)||typeof d.reminder!=='string'||!/^($|\d{4}-\d\d-\d\d)$/.test(d.reminder))throw Error()
   clean[id]={stage:d.stage,extra:d.extra.filter(x=>typeof x==='string'),reminder:d.reminder,items:Object.fromEntries(Object.entries(d.items).filter(([,v])=>[0,1,2].includes(v)))}
  }
  plans=clean;flags=data.flags||{};current=Object.hasOwn(clean,data.current)?data.current:Object.keys(clean)[0]||usual()
  remember=true
 }catch{storageWarning='無法讀取這台裝置的紀錄。請先列印保留進度。'}
}
function saveDevice(){
 if(!remember)return
 try{localStorage.setItem(deviceKey,snapshot());storageWarning=''}
 catch{remember=false;storageWarning='儲存失敗，請先列印或保留此頁。'}
}
window.addEventListener('storage',e=>{
 if(remember&&(e.key===deviceKey||e.key===null)){
  remember=false
  storageWarning='其他分頁已變更儲存紀錄。已暫停自動儲存，重新整理可載入最新進度。'
  if(page==='track'&&$('device'))$('device').outerHTML=devicePanel()
 }
})
function changeStorage(){
 if(remember){
  if(!confirm('要刪除這台裝置存下的清單嗎？這一頁仍可繼續使用，關閉後就不會保留。'))return
  try{localStorage.removeItem(deviceKey);remember=false;onlyNow=true;storageWarning=''}catch{storageWarning='無法清除，請檢查瀏覽器設定。'}
 }else{
  onlyNow=false;remember=true;saveDevice()
 }
 if(page==='track')showDevice()
}
function showDevice(){
 const el=$('device')
 if(el)el.outerHTML=devicePanel()
 if($('unsaved'))$('unsaved').hidden=remember||onlyNow
}
function devicePanel(){
 if(!Object.keys(plans).length&&!remember&&!storageWarning)return ''
 let body
 if(remember)body='<strong>已儲存，之後會自動更新</strong><p>下次用同一台手機或電腦、同一個瀏覽器，打開「我的申請」就能接著辦。</p>'+B('刪除這裡存的清單','changeStorage()')
 else if(onlyNow&&!storageWarning)body='<strong>這次不儲存</strong><p>關閉或重新整理後，這份清單就會消失。</p>'+B('我想改成儲存','onlyNow=false;showDevice()')
 else body='<strong>下次還要接著辦嗎？</strong><p>存好後，用同一台裝置和瀏覽器打開「我的申請」，就能繼續。</p>'+
 '<small>會自動存下申請、勾選項目、待辦和日期。共用手機或電腦請選「不用」。</small>'+
 '<div>'+B('要，存到這台裝置','changeStorage()','primary')+B('不用，只看這次','onlyNow=true;showDevice()')+'</div>'+
 '<small>不儲存，關閉或重新整理後清單就會消失。</small>'
 return '<div id="device" aria-live="polite">'+(storageWarning?'<p role="alert">'+E(storageWarning)+'</p>':'')+body+'</div>'
}
