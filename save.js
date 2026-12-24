let accountState=null, revision=null, savedSnapshot='', loginTimer
function snapshot(){
  return JSON.stringify({plans,flags,current:plans[current]?current:Object.keys(plans)[0]})
}
function savePanel(){
  const signed=accountState?.provider
  const note=!signed?'訪客進度只保留到重新整理。儲存或讀取時才需要登入。':
    (savedSnapshot===snapshot()?'已儲存至本機服務。':'目前內容尚未儲存。')+' 已使用 '+signed.toUpperCase()+' 登入。'
  return '<div class="store"><p>'+note+'</p>'+B('儲存進度',"openStore('save')",'primary')+
    B('讀取進度',"openStore('load')")+(signed?B('刪除儲存紀錄',"openStore('delete')")+B('登出','signOut()'):'')+'</div>'
}
async function api(action,args={}){
  const r=await post('account',JSON.stringify({action,session:accountState?.session,...args}))
  if(r.error==='conflict')throw Error('另一個分頁已更新，請先讀取進度。')
  if(r.error)throw Error('登入已過期或帳號已切換。請重新登入。')
  return r
}
function message(t){$('saveMsg').textContent=t}
function saveError(e){message(e.message||'暫時無法連線或待辦過長，尚未變更儲存紀錄。')}
async function openStore(action){
  const dlg=$('account')
  dlg.innerHTML='<h2>我的申請</h2><div id="choices"></div><p role="status" id="saveMsg"></p>'+B('返回','document.getElementById("account").close()')
  dlg.showModal()
  dlg.onclose=()=>{clearInterval(loginTimer);if(page==='track')render()}
  message('正在確認登入狀態…')
  try{
    if(action==='save'&&!Object.keys(plans).length)return message('請先勾選文件、更新案件狀態或加入待辦。')
    if(!online)throw Error('請用啟動程式開啟本機服務。')
    const status=await api('status')
    if(!dlg.open)return
    if(status.session!==accountState?.session){revision=null;savedSnapshot=''}
    accountState=status
    if(status.provider)return await confirmStore(action)
    $('choices').innerHTML='<p>登入後可以在這台電腦的服務讀取或儲存進度。也可以先不登入，繼續使用。</p>'+
      ['line','google'].map(p=>'<button class="oauth '+p+'" '+(status.providers.includes(p)?'':'disabled')+
       ' onclick="login(\''+p+'\',\''+action+'\')">使用 '+(p==='line'?'LINE':'Google')+' 登入'+(status.providers.includes(p)?'':'（尚未設定）')+'</button>').join('')
    message('只用來辨識帳號。LINE 與 Google 各有獨立的進度。')
  }catch(e){saveError(e)}
}
async function login(provider,action){
  const child=window.open('about:blank','_blank','width=520,height=720')
  if(!child)return message('請允許登入彈出視窗後重試。')
  child.opener=null
  try{
    const r=await api('start',{provider})
    child.location.replace(r.url)
    message('請在新視窗完成登入。若取消，請返回後再試。')
    $('choices').innerHTML=''
    const end=Date.now()+600000
    loginTimer=setInterval(async()=>{
      try{
        if(Date.now()>end)throw Error('登入逾時，請返回後再試。')
        const status=await api('status')
        if(!$('account').open||!status.provider||accountState?.provider)return
        clearInterval(loginTimer)
        accountState=status;revision=null;savedSnapshot=''
        await confirmStore(action)
      }catch(e){clearInterval(loginTimer);saveError(e)}
    },1200)
  }catch(e){child.close();saveError(e)}
}
async function confirmStore(action){
  const remote=await api('load')
  if(!$('account').open)return
  if(action!=='save'&&!remote.data)return message('這個帳號還沒有儲存紀錄。')
  if(action==='save'&&revision!==null&&revision!==remote.rev)throw Error('進度已更新，請先讀取再儲存。')
  const prompt={
    save:(remote.data?'此動作會取代帳號原有進度。':'')+'會儲存申請項目、勾選條件、文件狀態、待辦及日期。請勿填寫個資。對話、公文原文與照片不會儲存。',
    load:'讀取後會取代目前的案件與待辦，未儲存的修改會消失。',
    delete:'刪除這個帳號在本機服務的所有進度？目前頁面仍會保留。'
  }
  $('choices').innerHTML='<p>'+E(prompt[action])+'</p><button class="primary" id="commit">'+({save:'確認儲存',load:'確認讀取',delete:'確認刪除'})[action]+'</button>'
  message('已使用 '+accountState.provider.toUpperCase()+' 登入')
  $('commit').onclick=async function(){
    this.disabled=true
    try{
      const snap=snapshot()
      if(action==='load'){
        const fresh=await api('load')
        if(!fresh.data)throw Error('紀錄已刪除。')
        ;({plans,flags,current}=fresh.data)
        revision=fresh.rev;savedSnapshot=snapshot()
      }else{
        const r=await api(action,{rev:remote.rev,data:action==='save'?JSON.parse(snap):null})
        revision=r.rev;savedSnapshot=action==='save'?snap:''
      }
      $('choices').innerHTML=''
      message({load:'已讀取進度。',save:'進度已儲存。',delete:'已刪除儲存紀錄。'}[action])
      render()
    }catch(e){saveError(e)}
  }
}
async function signOut(){
  if(!confirm('登出會清除此頁內容與瀏覽器交接紀錄。確定已儲存需要的進度嗎？'))return
  try{await api('logout');localStorage.removeItem(key);location.replace(location.pathname+'#home');location.reload()}
  catch{alert('登出未完成，請重新連線再試。')}
}
