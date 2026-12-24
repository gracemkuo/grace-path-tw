// 回饋只記錄頁面、選項與日期在本機，不收對話內容或個人資料。
const feedbackKey = 'grace-path-feedback-v1';
const feedbackPages = {home:'說說近況', find:'查資源', docs:'備文件', letter:'看公文', human:'找真人', track:'我的進度', about:'理念', audit:'來源與查核', desk:'顧問工作台'};

function currentFeedbackPage() {
  const id = (location.hash || '#home').slice(1) || 'home';
  return feedbackPages[id] || id;
}

function giveFeedback(choice) {
  const page = currentFeedbackPage();
  const date = new Date().toISOString().slice(0, 10);
  try {
    const rows = JSON.parse(localStorage.getItem(feedbackKey) || '[]');
    rows.push({page, choice, date});
    localStorage.setItem(feedbackKey, JSON.stringify(rows.slice(-100)));
  } catch {}
  const title = encodeURIComponent('回饋：' + page + '／' + choice);
  const body = encodeURIComponent('頁面：' + page + '\n選項：' + choice + '\n日期：' + date + '\n\n（請勿填寫姓名、電話、證號或對話內容）');
  const url = 'https://github.com/gracemkuo/grace-path-tw/issues/new?title=' + title + '&body=' + body;
  const box = document.getElementById('feedback-status');
  if (box) box.innerHTML = '謝謝你告訴我們。 <a target="_blank" rel="noreferrer" href="' + url + '">也可以到 GitHub 留下回饋 ↗</a>';
}

// 大字版：記住選擇，下次打開沿用。
function applyLargeText(on) {
  document.documentElement.classList.toggle('large', !!on);
  const btn = document.getElementById('large-toggle');
  if (btn) {
    btn.setAttribute('aria-pressed', String(!!on));
    btn.textContent = on ? '標準字' : '大字版';
  }
}
function toggleLargeText() {
  const on = !document.documentElement.classList.contains('large');
  try { localStorage.setItem('grace-path-large-text', on ? '1' : '0'); } catch {}
  applyLargeText(on);
}
try { applyLargeText(localStorage.getItem('grace-path-large-text') === '1'); } catch {}
