// 公開版的匿名使用統計（GoatCounter）。只送固定的頁名和動作名，不讀取任何輸入內容。
// GoatCounter 的網站代碼。改成空字串就完全不送。
const statsCode='grace-path'
const statsHost='gracemkuo.github.io'
const statsPages={home:'說說近況',find:'查資源',track:'我的申請',letter:'看公文',human:'找真人',about:'理念',audit:'來源與查核'}
const statsEvents={visit:'來訪','call-1957':'點擊 1957','open-source':'開啟來源連結','read-letter':'選了公文照片','open-feedback':'打開回饋'}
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
// 頁尾的來訪人次。每次開啟網站只送一筆 visit，GoatCounter 會把同一人 8 小時內的重複來訪併成一次。
// 數字由 GoatCounter 計算，約每 4 小時更新；讀不到或還是 0 就不顯示。
async function showVisits(){
  try{
    const r=await fetch('https://'+statsCode+'.goatcounter.com/counter/visit.json')
    if(!r.ok)return
    const n=Number(String((await r.json()).count).replace(/\D/g,''))
    if(n>0)document.querySelector('footer').insertAdjacentHTML('beforeend','<p id="visits" style="flex-basis:100%;margin:0;text-align:center">累積來訪 '+n.toLocaleString('en-US')+' 人次</p>')
  }catch{}
}
if(statsOn()){sendStat('visit',statsEvents.visit,true);showVisits()}
countPage()
