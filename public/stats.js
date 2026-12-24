// 公開版的匿名使用統計（GoatCounter）。只送固定的頁名和動作名，不讀取任何輸入內容。
// GoatCounter 的網站代碼。改成空字串就完全不送。
const statsCode='grace-path'
const statsHost='gracemkuo.github.io'
const statsPages={home:'說說近況',find:'查資源',track:'我的申請',letter:'看公文',human:'找真人',about:'理念',audit:'來源與查核'}
const statsEvents={'call-1957':'點擊 1957','open-source':'開啟來源連結','read-letter':'選了公文照片','open-feedback':'打開回饋'}
// 本機預覽不計，瀏覽器要求不要追蹤時也不計。
const statsOn=()=>!!statsCode&&location.hostname===statsHost&&navigator.doNotTrack!=='1'&&!navigator.globalPrivacyControl
function sendStat(path,title,event){
  const q=new URLSearchParams({p:path,t:title,rnd:Math.random().toString(36).slice(2)})
  if(event)q.set('e','true')
  else{
    // 來源只留網域，不送完整網址
    try{const from=new URL(document.referrer);if(from.host!==location.host)q.set('r',from.origin)}catch{}
    q.set('s',String(screen.width))
  }
  const url='https://'+statsCode+'.goatcounter.com/count?'+q
  try{if(!navigator.sendBeacon||!navigator.sendBeacon(url))new Image().src=url}catch{}
}
let statsLast=''
function countPage(){
  if(!statsOn()||page===statsLast||!Object.hasOwn(statsPages,page))return
  statsLast=page
  sendStat('/'+page,statsPages[page],false)
}
function countEvent(name){if(statsOn())sendStat(name,statsEvents[name],true)}
// 電話只計 1957。1925、113、110、119 與其他電話一律不計，危機提示也不計。
function statForClick(target){
  if(target.closest('a[href="tel:1957"]'))return 'call-1957'
  if(target.closest('#screen a[target="_blank"]'))return 'open-source'
  if(target.closest('button[onclick="openFeedback()"]'))return 'open-feedback'
  return ''
}
document.addEventListener('click',e=>{const name=statForClick(e.target);if(name)countEvent(name)},true)
document.addEventListener('change',e=>{if(['camera','album'].includes(e.target.id)&&e.target.files?.length)countEvent('read-letter')},true)
window.addEventListener('hashchange',countPage)
if(statsCode)document.querySelector('footer').insertAdjacentHTML('beforeend','<p id="stats-note" style="flex-basis:100%;margin:0;text-align:center">我們用 GoatCounter 統計頁面瀏覽和部分按鈕的使用次數，不會記錄你輸入的內容。</p>')
countPage()
