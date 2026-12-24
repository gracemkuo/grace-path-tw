const feedbackPages = {home:'說說近況', find:'查資源', docs:'備文件', letter:'看公文', human:'找真人', track:'我的申請', about:'理念', audit:'來源與查核', desk:'顧問工作台'};

const feedbackEmail = 'eating1210kg@gmail.com';

// Only include known page names. Never forward a raw hash or user input.
function feedbackUrl(choice, byEmail = false) {
  const id = location.hash.slice(1);
  const page = Object.hasOwn(feedbackPages,id) ? feedbackPages[id] : feedbackPages.home;
  const title = encodeURIComponent('回饋：' + page + '／' + choice);
  const body = encodeURIComponent('頁面：' + page + '\n\n請勿填寫個資、案件細節或貼上對話截圖。');
  if (byEmail) return 'mailto:' + feedbackEmail + '?subject=' + encodeURIComponent('恩典有路') + title + '&body=' + body;
  return 'https://github.com/gracemkuo/grace-path-tw/issues/new?title=' + title + '&body=' + body;
}

function openFeedback() {
  document.getElementById('email').href = feedbackUrl('意見', true);
  document.getElementById('correction').href = feedbackUrl('資料錯誤');
  document.getElementById('suggestion').href = feedbackUrl('網站建議');
  document.getElementById('feedback').showModal();
}

async function copyEmail(btn) {
  const status = document.getElementById('email-status');
  try { await navigator.clipboard.writeText(feedbackEmail); status.textContent = '已複製信箱。'; }
  catch { status.textContent = '請長按上面的信箱來複製。'; }
}
