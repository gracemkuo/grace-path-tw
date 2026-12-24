// Only confirmed checklist choices write to the existing case tracker.
let conversation = {}, suggestion = {}, pendingRequest = false
function restart(){
  ctx=[];topics=[];facts={};area='未確認';scope='全部地區';turn=0;version++
  conversation={};suggestion={};pendingRequest=false;render()
}
function home(){
  const composer = '<form id="say" onsubmit="ask(document.getElementById(\'msg\').value);return false">'+
    '<textarea id="msg" aria-label="描述近況" placeholder="'+(ctx.length?'想再說些什麼？':'想到什麼就說什麼，例如：房租快繳不出來，不知道能找誰…')+'" maxlength="500" rows="2" required oninput="this.style.height=\'auto\';this.style.height=Math.min(this.scrollHeight,160)+\'px\'"></textarea>'+
    '<div class="sendrow"><span id="wait" role="status">'+(pendingRequest?'正在查詢資料…':'只用虛構情境，請勿輸入個資')+'</span><button class="primary" '+(pendingRequest?'disabled':'')+'>'+(ctx.length?'送出訊息 ↑':'陪我找下一步 →')+'</button></div></form>'
  const intro='<div class="intro"><div><div class="eyebrow">我是小路，陪你找福利</div><h1>最近，還好嗎？</h1><p>說說你遇到的困難，不用先知道補助叫什麼。</p>'+composer+'</div>'+companions()+trail()+'</div>'
  const messages=ctx.join('').replace(/<div class="(user|reply)">/g,(tag,role)=>tag+chatPortrait(role))
  const dialogue='<div class="conversation"><div class="chathead"><h2>和小路聊聊</h2>'+B('重新聊','restart()')+'</div><div class="messages" role="log" aria-label="對話紀錄">'+messages+'</div>'+composer+'</div>'
  const hints=['房租快繳不出來','生活費不夠','負擔不起醫藥費','一個人帶孩子','照顧家中長輩','最近失業了','看不懂政府來信','想找真人談談']
  const shortcuts='<div class="grid">'+hints.map((x,i)=>B(x,'ask(cases['+i+'])').replace('>'+x,'>'+icon(i)+x)).join('')+'</div>'
  return (ctx.length?dialogue+'<details><summary>換個情境聊聊</summary>'+shortcuts+'</details>':intro+'<h2>或是，從一件事開始</h2>'+shortcuts)+
   '<p class="safe"><small>有立即危險請撥 <a href="tel:110">110</a>，緊急救護 <a href="tel:119">119</a>。</small></p>'
}
function acceptPlan(id){
  const rows=suggestion[id]
  if(!rows||expired(pick(id)))return
  if(['low','mid'].includes(id)){
    flags[0]=true
    documentCatalog.conditional.forEach((item,i)=>flags[i+1]=rows.some(row=>row.label===item))
  }
  current=id
  plan()
  for(const item of rows) if(item.blocked&&plan().items[item.label]!==1)plan().items[item.label]=2
  go('docs')
}
function presentAnswer(text,answer){
  conversation=answer.state
  topics=answer.ids
  const known=answer.state.facts
  if(known.place==='taipei')setArea('臺北市')
  else if(counties.includes(known.county))setArea(known.county)
  else if(known.place==='other')setArea('其他縣市')
  const matches=toolset.search(answer.ids)
  suggestion=answer.checklists
  const f=conversation.facts
  let response=matches.length?'可以先了解'+matches.slice(0,3).map(r=>r.name).join('、')+'。這些是詢問方向，資格由受理單位確認。':'目前找不到可確認的方案。你可以撥 1957 詢問，或請真人一起找。'
  if(f.job==='no'&&suggestion.work)response+=' 拿不到離職證明時，先問公立就業服務機構能否經同意改用書面說明。'
  if(f.relative==='yes')response+=' 如果聯絡親人不安全，先請社工或公所協助，詢問能否查調。'
  if(f.registration==='no')response+=' 戶籍在其他縣市，請先確認戶籍地的受理窗口。'
  if(f.age==='yes'&&suggestion.baby)response+=' 家中有未滿兩歲的孩子，請一併確認托育方式。'
  const prompt=answer.question?'<h3>'+E(answer.question)+'</h3>'+answer.answers.map(x=>B(x,'ask('+JSON.stringify(x)+')')).join(''):''
  const check=Object.entries(suggestion).map(([id,rows])=>'<article><b>'+E(pick(id).name)+' · '+rows.length+' 項核對事項</b><ul>'+
   rows.map(item=>'<li>'+E(item.label.split('｜')[0])+(item.blocked?'（需要協助）':'')+'</li>').join('')+'</ul>'+
   B('帶入文件助手',"acceptPlan('"+id+"')",'primary')+' <a target="_blank" rel="noreferrer" href="'+pick(id).url+'">核對來源 ↗</a></article>').join('')
  for(let i=0;i<ctx.length;i++)if(ctx[i].includes('<!--actions-->'))ctx[i]=ctx[i].includes('小路整理的文件清單')?'':ctx[i].split('<!--actions-->')[0]+'</div>'
  ctx.push('<div class="user">'+E(text)+'</div>','<div class="reply">'+E(response)+'<!--actions-->'+prompt+' '+A('找真人','human')+'</div>')
  if(check)ctx.push('<div class="reply"><h2>小路整理的文件清單</h2><!--actions-->'+check+'</div>')
  if(matches.length)ctx.push('<details><summary>查看 '+matches.length+' 項資源和資料來源</summary>'+matches.map(card).join('')+'</details>')
  ctx.push('<small>'+(answer.mode==='model'?'本機 AI':'本機規則備援')+' · 未送件</small>')
  render()
  const all=document.querySelectorAll('.user')
  all[all.length-1].scrollIntoView()
}
async function consult(text,tick){
  pendingRequest=true
  const label=$('wait')
  if(label)label.innerHTML=thinking()
  try{
    const answer=await post('agent',JSON.stringify({text,state:conversation}))
    if(tick!==version||page!=='home')return true
    if(answer.mode==='urgent')return false
    pendingRequest=false
    presentAnswer(text,answer)
    return true
  }catch{return false}
  finally{if(tick===version)pendingRequest=false}
}
function overview(){
 const ids=Object.keys(plans)
 const cards=ids.map(id=>{
  const d=plans[id],items=Object.values(d.items)
  return '<article><h3>'+pick(id).name+'</h3><p>'+stages[d.stage]+'　已備 '+items.filter(x=>x===1).length+' 項　受阻 '+items.filter(x=>x===2).length+' 項　待辦 '+d.extra.length+' 項</p>'+
    (d.reminder?'<p>下次確認　'+E(d.reminder)+'</p>':'')+B('查看案件',"current='"+id+"';render();document.getElementById('case').scrollIntoView()")+B('核對文件',"selectPlan('"+id+"')")+'</article>'
 }).join('')
 return '<h1>我的進度</h1>'+savePanel()+ (cards||'<p>還沒有開始的案件。先選一個申請項目，或回首頁聊聊。</p>')+
 (ticket()?'<p>公益顧問　'+E(ticket().status)+' '+A('查看回覆','human')+'</p>':'')+'<h2 id="case">案件明細</h2>'
}
