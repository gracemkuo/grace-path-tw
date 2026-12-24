# 恩典有路 Grace Path · 福利申請陪伴

[gracemkuo/grace-path-tw](https://github.com/gracemkuo/grace-path-tw) · 從不知道怎麼辦，到有人陪你辦。

有些難處，一時還不敢跟別人說。沒關係，可以先跟小路說說看。

像平常聊天那樣打字就好，不用先知道補助叫什麼，也不用先把話想清楚。AI 會試著聽懂你遇到的困難，一次只問一個問題，陪你找可以問的福利、理出要準備的文件。收到看不懂的補件通知，也可以一起看。等你準備好開口了，再把想問的事整理成一段話，帶著它去找人幫忙。

AI 是陪你理出頭緒，不能替你決定資格，也不能代替真人。如果你有危險，或覺得撐不下去，請直接打電話：安心專線 1925、保護專線 113、緊急求助 110 或 119。

目前 AI 對話只在本機版，[公開試用網站](https://gracemkuo.github.io/grace-path-tw/)是用關鍵字幫你查。找真人的交接流程還是模擬演練，沒有人值班。

**只用虛構資料。** 這是本機試作，沒有接上政府送件、LINE 訊息或真人值班。資料須向原單位確認。交接摘要保存在同一瀏覽器的 localStorage，演練結束後請清除。不要把真實公文、對話、憑證或個人身分資料放進 Git 或 Issue。

## 資料夾

```text
server.py            唯一入口，對外網址都在這裡
services/            後端服務，一個檔案或資料夾負責一件事
  agent/loop.py      福利顧問 agent：對話迴圈、工具、限制
  agent/model.py     本機模型的啟動與呼叫
  accounts.py        LINE／Google 登入與進度保存
  ocr.ps1            公文照片辨識
  refresh.py         每日巡檢福利來源
  log.py             錯誤紀錄，不含個資
  settings.py        共用設定與環境變數
web/                 瀏覽器畫面
public/              公開試用版差異（理念頁、無後端時的文案）
data/                福利資源、文件清單、危機語句、替代方案、巡檢結果（前後端共用）
docs/                設計書、操作說明、模擬通知
scripts/             一次性安裝工具
tests/               自動測試
  eval/              真模型品質測試
```

新增服務時放進 services/，再到 server.py 加一個網址。程式檔名用英文小寫加底線，給人讀的文件可用中文。

## 本機啟動

舊版相容性說明：若未建立 GracePath 目錄，仍會使用原有 LittleLamp 資料目錄。舊的 LAMP_ 環境變數仍可使用，GRACE_PATH_ 優先。

Windows 10/11、Python 3.10 以上。使用 Windows 內建繁體中文 OCR 需有相應語言套件及 Windows PowerShell。一般功能不需要安裝 Python 套件。

雙擊「啟動恩典有路.cmd」，或在專案目錄執行以下指令。

```sh
python -B server.py
```

在瀏覽器開啟 http://127.0.0.1:18743/ 。用 Ctrl+C 停止。請保持只監聽本機。若只開 web/index.html，無法使用相片辨識。本機模型可用時會優先啟用，說明見 [操作說明](docs/操作說明.txt)。

## 演練

1. 輸入「我被裁員了，還有孩子要養」，依序回答居住地與離職證明問題。
2. 在文件助手標記受阻文件，編輯摘要並同意交接。
3. 在同一瀏覽器開啟顧問工作台，認領並回覆。回到第一頁撤回紀錄。
4. 用虛構補件通知測試辨識和校對，確認後再匯出回訪日曆。

## 測試

在專案根目錄使用 Node.js 20 以上與 Python 3.10 以上。兩套測試只依賴標準函式庫，無須真實使用者資料。前端使用固定日期，後端使用隨機本機連接埠，來源異動使用模擬資料。Windows 可雙擊「執行測試.cmd」。

```sh
node --test tests/app.test.cjs
python -B -m unittest discover -s tests -v
```

測試涵蓋對話、緊急分流、文件與案件狀態、資料有效性、通知解析、同意交接、來源巡檢及 HTTP 邊界。實際 OCR、外部網站和模型效果另行驗證。

## AI 品質測試

改過提示詞、主題、規則或模型後，雙擊「執行AI品質測試.cmd」，或執行 `python -B tests/eval/run_eval.py`。它用真正的本機模型跑 tests/eval/cases.json 的 42 句虛構說法，約 4 分鐘，檢查有沒有找對需求、有沒有亂猜身分。只評第一輪選主題，不評多輪對話。2026-12-24 的結果是找對 39 句、亂猜身分 2 句，門檻寫在 goal.json。看到新的說法就加進去，不要為了通過而刪掉失敗的句子。

## 錯誤紀錄

服務會寫入資料目錄下的 `logs/agent.jsonl`（`%LOCALAPPDATA%/GracePath`，舊安裝為 `LittleLamp`）。只記時間、網址、模式、步驟、耗時、錯誤類型和程式行號。不記使用者文字、選到的主題、錯誤訊息內容或帳號。單檔約 500 KB 後換檔，只留一份舊檔。可用 GRACE_PATH_LOG_DIR 改位置。

## 危機語句

緊急分流的規則在 data/safety.js，前後端共用，並先於模型執行。發現漏掉的說法時，先加進 tests/crisis_cases.json，再改規則並跑測試。固定規則無法涵蓋所有說法，正式開放前需由社工或自殺防治專業審閱。

## 資料維護

[統一設計書](docs/統一設計書.md) 說明功能、服務界線與驗收情境。資源來自公開頁面，每筆包含來源連結與查閱日。維護者可執行 `python services/refresh.py` 巡檢公開來源，檢視 data/status.js 和 CSV 的差異。程式產生的異動需人工複核，請勿將抓取時間當成政策確認時間。


## 本機 AI 與角色分工

首頁可以自由提問或點選情境。牧羊犬小路是唯一的對話助手，小羊恩恩和白鴿橄欖只出現在插畫。我的進度獨立顯示各案狀態。

Windows x64 可在 PowerShell 執行 `./scripts/setup_model.ps1` 下載經指紋驗證的 [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b13683) 與 [Qwen3 1.7B Q8](https://huggingface.co/Qwen/Qwen3-1.7B-GGUF)，約 1.9 GB。預設讀取 `%LOCALAPPDATA%/GracePath/bin/llama-server.exe` 和同層 bin 目錄外的 `model.gguf`。亦可用 GRACE_PATH_RUNTIME 指定可信任的本機資料夾。已安裝免重裝。權重和引擎不進 Git。

參考 [learn-claude-code](https://github.com/shareAI-lab/learn-claude-code) 的工具分派與回合設計。每輪最多三步。模型在允許的選項中選擇查詢主題及追問，程式限制可呼叫的工具。services/agent/loop.py 依地區、查閱日、截止時間和異動狀態過濾資料，與前端共用 data/checklists.js。只有明確回答才會加入條件文件。按「帶入文件助手」後才套用，不能由模型代送件。每次回覆下方會標示實際使用的模式。

本機模型初次推論需等待，可能誤解語意。若頁面顯示資料過期，先核對來源，不要只修改查閱日期。請勿從外網開放服務。GitHub 只有程式碼，沒有使用者個案或線上服務。

## 選擇性登入與保存

訪客可直接使用所有諮詢和核對工具。「我的進度」提供手動儲存、讀取、刪除及登出。登入後仍須確認才會寫入。清除試用資料不會刪除帳號紀錄。LINE 與 Google 各自獨立。工作階段有效一小時，重啟服務須再登入。

請為本專案獨立註冊 [LINE Login](https://developers.line.biz/en/docs/line-login/integrate-line-login/) 網頁應用及 [Google Web OAuth](https://developers.google.com/identity/openid-connect/openid-connect) 用戶端。將下列變數設在啟動服務的環境中，重啟服務。不要提交金鑰。未設定的選項會停用。

| 服務 | 環境變數 | 本機回呼網址 |
|---|---|---|
| LINE | GRACE_PATH_LINE_CLIENT_ID、GRACE_PATH_LINE_CLIENT_SECRET | http://127.0.0.1:18743/auth/line/callback |
| Google | GRACE_PATH_GOOGLE_CLIENT_ID、GRACE_PATH_GOOGLE_CLIENT_SECRET | http://127.0.0.1:18743/auth/google/callback |

僅在提供者允許該回呼網址時使用。使用瀏覽器允許彈出視窗。提供者只需 openid 權限。登入後帳號以提供者、用戶端和使用者識別碼的摘要區分，權杖不寫入磁碟。進度在 %LOCALAPPDATA%/GracePath/progress.sqlite3，包含申請項目、條件、文件狀態、待辦和日期。SQLite 檔案未另加密，只用虛構資料。對話、照片和公文原文不會自動寫入。手動加入的待辦可能包含公文摘錄，儲存前請核對。此版本限本機，尚無跨裝置同步。

選用瀏覽器測試需安裝 Playwright 和 Chromium，或將 EDGE_PATH 設為 Edge 執行檔。執行 `node tests/story.cjs`。此測試僅使用暫存資料庫及模擬提供者，正式服務未提供模擬登入入口。


## 圖像來源

小狗「小路」、小羊「恩恩」、白鴿「橄欖」的插畫（`web/companions.png`）與 logo（`web/favicon.svg`）均由 AI 生成。


## 公開試用版部署

公開版來源都在 `main`：`web/` + `data/` + `public/`。本機產生：

```sh
python scripts/build_public.py   # 產出 dist-public/，不進 Git
```

需要 Pillow 才能把插畫轉成 WebP（`pip install Pillow`）；沒有時會警告並沿用 PNG。
push 到 `main` 後，GitHub Actions（`.github/workflows/deploy-pages.yml`）會跑前後端測試、
build，再把 `dist-public/` 推到 `gh-pages` 分支，GitHub Pages 隨即更新。不需手動複製檔案。
