# 深耕資訊自學站

個人自學網站，非營新醫院官方網站。內容是深耕計畫資訊工作的 8 個自學單元與工作台。

- 網站：https://rangching.github.io/htsp-it-notes/
- 收案規則、人數、代號與金額範例都是虛構的教學示意，不是營新醫院的實際流程或政策。
- 工作台與學習進度只存在使用者自己的瀏覽器（localStorage），不會上傳。請勿輸入病人資料。

| 檔案 | 內容 |
|---|---|
| `index.html`、`site.css` | 版面與路由 |
| `content.js` | 8 個單元的文字、練習、測驗與出處 |
| `rules.js` | 收案 KPI、達成率、資本門警戒的固定公式，首頁、工作台與模擬器共用 |
| `work.js` | 工作台 |
| `labs/`、`labs.js` | 收案規則模擬器 |
| `videos.js` | 影片連結 |

本機預覽：`python3 -m http.server 8297`

原創文字與程式以 CC BY-NC-SA 4.0 授權；`vendor/katex/` 依 MIT 授權。
