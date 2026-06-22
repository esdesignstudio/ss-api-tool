# SS API Tool

精簡版 Postman — 自架的 API 測試工具，給團隊內部共用。

## 快速開始

```sh
pnpm install
pnpm dev
```

開啟 `http://localhost:3000`，預設帳密 `admin` / `admin`。

## 環境變數

| 變數 | 預設值 | 說明 |
|---|---|---|
| `AUTH_USER` | `admin` | 登入帳號 |
| `AUTH_PASS` | `admin` | 登入密碼 |
| `JWT_SECRET` | `dev-secret-change-me` | JWT 簽章金鑰（部署時務必改） |
| `DB_PATH` | `./data/app.db` | SQLite 檔案路徑 |
| `PORT` | `3000` | dev 與 preview 連接埠 |

## 功能

- 共用帳密登入（單一帳號給團隊用）
- Project → Folder（巢狀）→ API 樹狀結構
- 多 environment 切換 + `{{var}}` 變數替換
- Auth 繼承：API → folder → project default
- 後端 proxy 發送，避開 CORS
- **Post-Response 變數提取**：宣告式規則，登入後自動寫 token 進變數
- 匯入 Postman Collection v2.1.0
- 匯出回 Postman Collection v2.1.0
- 內建亮 / 暗主題

## Claude Desktop App 預覽

`.claude/launch.json` 已設定好，在 Claude desktop app 按 preview 就會自動啟動。

## 部署

```sh
pnpm build
node .output/server/index.mjs
```

容器化部署時，掛載 `./data` volume 即可保留資料。

## 已知限制（第一版未做，留待後續）

- 請求歷史記錄
- Pre-request / Test 完整 JS 腳本
- 多帳號 / 權限分級
- WebSocket / GraphQL
