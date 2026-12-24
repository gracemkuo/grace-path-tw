// 公開試用版的差異都放在這裡，載入於 app.js 之後。
// 公開版沒有後端、登入、照片辨識或真人值班，不能讓人以為有。
// 自傷的判斷與 app.js 共用 data/safety.js
const askBase=ask
ask=async function(s){
  s=s.trim()
  const alerts=crisis(s)
  if(!alerts.includes('selfharm'))return askBase(s)
  version++
  ctx.push('<div class="user">'+E(s)+'</div><div class="reply"><div class="note"><b>謝謝你說出來，這件事比申請補助重要。</b>\n現在就可以找人說說話：安心專線 <a href="tel:1925">1925</a>（24 小時、免費）。\n如果你已經受傷，或覺得可能會傷害自己，請馬上撥 <a href="tel:119">119</a> 或 <a href="tel:110">110</a>，也請找一個人陪在你身邊。'+(alerts.includes('danger')?'\n如果有人傷害你或家人，保護專線 <a href="tel:113">113</a> 也是 24 小時。':'')+'</div><p>這個網站沒有真人在看，請直接撥電話。生活上的困難可以晚一點再一起找，也可以撥 <a href="tel:1957">1957</a>。</p></div>')
  render()
  const all=document.querySelectorAll('.user');all[all.length-1].scrollIntoView()
}
const cardBase=card
card=r=>cardBase(r).replace('>請顧問協助<','>我該怎麼問？<')
const homeBase=home
home=()=>homeBase().replaceAll('本機規則','依關鍵字查詢').replace('只用虛構情境，請勿輸入個資','不用寫姓名、證號或地址，內容不會傳出去')
handoff=function(){
  return '<h1>找真人協助</h1><p>這個網站沒有真人值班。下面的電話可以找到人，請先看服務時間。</p>'+
    (closed1957()?urgentNote():'')+
    (draft?'<div class="note"><b>打電話時可以這樣問</b>\n'+E(draft)+'</div>':'')+
    card(pick('help'))+card(pick('legal'))+B('找各區社福中心',"searchFor('社工')",'primary')
}
savePanel=()=>'<div class="store"><p>進度只留在這個頁面，重新整理就會消失。需要保留請按「列印」或下載日曆。</p></div>'
const trackBase=track
track=()=>trackBase().replace('自行記錄，未連線政府。交接紀錄另存於本機。','自行記錄，沒有連線政府。')
const noticeBase=notice
notice=()=>noticeBase().replace('拍照看懂政府公文','看懂政府公文').replace('>使用虛構通知<','>先看範例<')
  .replace(/只用虛構通知。圖片先.*?否定詞。/,'把通知上的文字貼到下面，不要貼姓名、身分證字號或地址。文字只在你的瀏覽器裡處理，不會傳出去。')
  .replace(/<div class="note">要辨識照片.*?<\/div>/,'')
if(location.hash==='#desk')location.hash='#human'
$('mode').textContent='公開試用版'
render()
