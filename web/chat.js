// Only confirmed checklist choices write to the existing case tracker.
let conversation = {}, suggestion = {}, pendingRequest = false
function restart(){
  ctx=[];topics=[];facts={};area='未確認';scope='全部地區';turn=0;version++
  conversation={};suggestion={};pendingRequest=false;render()
}
// 首頁按鈕：顯示的字、送進對話的句子、圖示編號（web/story.js 的 icon）。前 12 個直接顯示，其餘收在「更多情況」。
const starters=[
  ['房租快繳不出來','我快繳不出房租了',0],['生活費不夠','生活費不夠用',1],['今天沒東西吃','今天沒有東西吃',8],['最近失業了','我被裁員了',5],
  ['負擔不起醫藥費','醫療費付不出來',2],['住院要請看護','家人住院，需要請看護',9],['照顧家中長輩','家裡長輩需要照顧',3],['需要輪椅或輔具','需要輪椅或其他輔具',10],
  ['想找育兒協助','我想找育兒協助',4],['家人過世了','家人過世，喪葬費付不出來',11],['看不懂政府來信','我收到補件通知',6],['想找真人談談','我想找真人談談',7],
  ['需要孕產協助','我懷孕了，需要協助',3],['孩子的學費','孩子的學費想問補助',6],['水電費繳不出來','繳不出電費和水費',1],['健保費繳不出來','健保費繳不出來',2],
  ['想找身障服務','我想找身障服務',10],['需要失智照顧協助','想了解失智照顧服務',3],['看病需要接送','長輩看病需要接送',2],['上班受傷了','上班受傷了',2],
  ['有債務或法律問題','我有債務問題，需要法律協助',6],['心情低落、睡不著','最近心情很低落，失眠睡不著',7],['沒有地方住','我沒有地方住',0],['出獄後找工作','出獄後想找工作',5]]
function home(){
  const composer = '<form id="say" onsubmit="ask(document.getElementById(\'msg\').value);return false">'+
    '<textarea id="msg" aria-label="描述近況" placeholder="'+(ctx.length?'想再說些什麼？':'想到什麼就說什麼，例如：房租快繳不出來，不知道能找誰…')+'" maxlength="500" rows="2" required oninput="this.style.height=\'auto\';this.style.height=Math.min(this.scrollHeight,160)+\'px\'"></textarea>'+
    '<div class="sendrow"><span id="wait" role="status">'+(pendingRequest?'正在查詢資料…':'只用虛構情境，請勿輸入個資')+'</span><button class="primary" '+(pendingRequest?'disabled':'')+'>'+(ctx.length?'送出訊息 ↑':'陪我找下一步 →')+'</button></div></form>'
  const intro='<div class="intro"><div><div class="eyebrow">我是小路，陪你找福利</div><h1>最近，還好嗎？</h1><p>說說你遇到的困難，不用先知道補助叫什麼。</p>'+composer+pageHelp('home')+'</div>'+companions()+trail()+'</div>'
  const messages=ctx.join('').replace(/<div class="(user|reply)">/g,(tag,role)=>tag+chatPortrait(role))
  const dialogue='<div class="conversation"><div class="chathead"><h2>和小路聊聊</h2>'+B('重新聊','restart()')+'</div><div class="messages" role="log" aria-label="對話紀錄">'+messages+'</div>'+composer+'</div>'
  const buttons=(from,to)=>'<div class="grid">'+starters.slice(from,to).map((x,i)=>B(x[0],'ask(starters['+(from+i)+'][1])').replace('>'+x[0],'>'+icon(x[2])+x[0])).join('')+'</div>'
  const shortcuts=buttons(0,12)+'<details class="more"><summary>更多情況（'+(starters.length-12)+'）</summary>'+buttons(12)+'</details>'
  return (ctx.length?dialogue+pageHelp('home')+'<details><summary>換個情境聊聊</summary>'+shortcuts+'</details>':intro+'<h2>或是，從一件事開始</h2>'+shortcuts)+
   '<p class="safe"><small>有立即危險請撥 <a href="tel:110">110</a>，緊急救護 <a href="tel:119">119</a>。</small></p>'
}
function acceptPlan(id,navigate=true){
  const rows=suggestion[id]
  if(!rows||expired(pick(id)))return
  if(['low','mid'].includes(id)){
    flags[0]=true
    documentCatalog.conditional.forEach((item,i)=>flags[i+1]=rows.some(row=>row.label===item))
  }
  current=id
  plan()
  for(const item of rows) if(item.blocked&&plan().items[item.label]!==1)plan().items[item.label]=2
  if(navigate)selectPlan(id)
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
  // 沒有要再問的問題時，直接列出最相關的服務和電話。
  const first=!answer.question&&matches[0]||null,more=matches.filter(r=>r!==first)
  let response=first?'':matches.length?'可以先了解'+matches.slice(0,3).map(r=>r.name).join('、')+'。這些是詢問方向，資格由受理單位確認。':'目前找不到可確認的方案。你可以撥 1957 詢問，或請真人一起找。'
  if(f.job==='no'&&suggestion.work)response+=' 拿不到離職證明時，先問公立就業服務機構能否經同意改用書面說明。'
  if(f.relative==='yes')response+=' 如果聯絡親人不安全，先請社工或公所協助，詢問能否查調。'
  if(f.registration==='no')response+=' 戶籍在其他縣市，請先確認戶籍地的受理窗口。'
  if(f.age==='yes'&&suggestion.baby)response+=' 家中有未滿兩歲的孩子，請一併確認托育方式。'
  const prompt=answer.question?'<h3>'+E(answer.question)+'</h3>'+answer.answers.map(x=>B(x,'ask('+JSON.stringify(x)+')')).join(''):''
  const check=Object.entries(suggestion).map(([id,rows])=>'<article><b>'+E(pick(id).name)+' · '+rows.length+' 項核對事項</b><ul>'+
   rows.map(item=>'<li>'+E(item.label.split('｜')[0])+(item.blocked?'（需要協助）':'')+'</li>').join('')+'</ul>'+
   B('加入我的申請',"acceptPlan('"+id+"')",'primary')+' <a target="_blank" rel="noreferrer" href="'+pick(id).url+'">核對來源 ↗</a></article>').join('')
  for(let i=0;i<ctx.length;i++)if(ctx[i].includes('<!--actions-->'))ctx[i]=ctx[i].includes('小路整理的文件清單')?'':ctx[i].split('<!--actions-->')[0]+'</div>'
  ctx.push('<div class="user">'+E(text)+'</div>','<div class="reply">'+E(response.trim())+(first?lead(first,false):'')+'<!--actions-->'+prompt+(['place','county'].includes(answer.state.pending)?'':suggestionsFor(matches))+' '+A('找真人','human')+'</div>')
  if(check)ctx.push('<div class="reply"><h2>小路整理的文件清單</h2><!--actions-->'+check+'</div>')
  if(more.length)ctx.push('<details><summary>查看'+(first?'其他 ':' ')+more.length+' 項資源和資料來源</summary>'+more.map(card).join('')+'</details>')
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
