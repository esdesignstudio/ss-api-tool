# SS API Tool

精簡版 Postman — 自架的 API 測試工具，給團隊內部共用。

## 快速開始（開發）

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
| `PORT` | `3000` | 服務連接埠 |

## 功能

- 共用帳密登入（單一帳號給團隊用）
- Project → Folder（巢狀）→ API 樹狀結構
- 多 environment 切換 + `{{var}}` 變數替換
- Auth 繼承：API → folder → project default
- 後端 proxy 發送，避開 CORS
- **Post-Response 變數提取**：宣告式規則，登入後自動寫 token 進變數
- 匯入 Postman Collection v2.1.0、匯出回 v2.1.0
- **MCP 模式**：把 API / folder / project 分享給 AI client 直接呼叫
- 內建亮 / 暗主題

---

## 部署（PM2，單一 process）

### 1. 在主機上 build

```sh
git clone git@github.com:esdesignstudio/ss-api-tool.git
cd ss-api-tool
pnpm install --frozen-lockfile
pnpm build
mkdir -p data
```

### 2. 設定帳號密碼

不要直接改 `ecosystem.config.cjs`（會被 commit）。複製一份本機專用的：

```sh
cp ecosystem.config.cjs ecosystem.config.local.cjs
```

編輯 `ecosystem.config.local.cjs` 的 `env` 區塊，**至少改這三個**：

```js
env: {
    NODE_ENV: 'production',
    PORT: 3000,
    AUTH_USER: '你的帳號',        // ← 改這
    AUTH_PASS: '你的密碼',        // ← 改這
    JWT_SECRET: '一段長亂碼',     // ← 改這，產生方式如下
    DB_PATH: './data/app.db'
}
```

**產 JWT secret**：

```sh
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

> `ecosystem.config.local.cjs` 已在 `.gitignore` 中，不會被 commit。

### 3. 用 pm2 啟動

```sh
pm2 start ecosystem.config.local.cjs
pm2 save
pm2 startup    # 跟著指示讓 pm2 開機自動啟動
```

### 4. 常用指令

```sh
pm2 status                    # 看狀態
pm2 logs ss-api-tool          # 看 log
pm2 restart ss-api-tool       # 重啟
pm2 stop ss-api-tool          # 停止
pm2 delete ss-api-tool        # 從 pm2 移除
```

### 5. 更換帳號密碼（部署後）

```sh
vim ecosystem.config.local.cjs   # 改 AUTH_USER / AUTH_PASS
pm2 restart ss-api-tool --update-env
```

`--update-env` 一定要加，不然 pm2 會沿用舊的 env。

### 6. 更新版本

```sh
git pull
pnpm install --frozen-lockfile
pnpm build
pm2 restart ss-api-tool
```

`data/` 與 `ecosystem.config.local.cjs` 都不會被 git 覆蓋。

---

## Claude Desktop App 預覽（開發用）

`.claude/launch.json` 已設定好，在 Claude desktop app 按 preview 自動啟動 dev server。

## 已知限制（第一版未做）

- 請求歷史記錄
- Pre-request / Test 完整 JS 腳本
- 多帳號 / 權限分級
- WebSocket / GraphQL
