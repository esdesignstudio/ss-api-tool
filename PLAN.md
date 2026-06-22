# ss-api-tool — 精簡版 Postman (第一版規劃)

一個自架的 API 測試工具，給團隊內部共用。提供 Postman 主要工作流程（專案 / 資料夾 / API / 環境變數 / 認證 / 匯入匯出），並用後端 proxy 發送請求避免 CORS。

---

## 1. 目標與非目標

### 目標
- 單一共用帳密登入，部署至公司主機後團隊共用
- 樹狀管理：Project → Folder (可巢狀) → API
- 多 Environment 切換 + `{{var}}` 變數替換
- Auth 多種類型 (Bearer / Basic / API Key)，可在 Project / Folder / API 階層繼承
- 後端 proxy 發送請求並回傳 status / time / size / body / headers
- 匯入 Postman v2.1.0 JSON、匯出回 v2.1.0 JSON
- **登入流自動化**：宣告式 Post-Response 規則，自動把 response 欄位寫進變數 (覆蓋登入綁 token 場景)
- UI 風格沿用 `es-gonuxt/ES_CMS_CLIENT`：`@nuxt/ui` v4 + Tailwind v4 + Lucide icons，內建亮 / 暗主題切換

### 非目標 (第一版不做)
- 請求歷史記錄
- Pre-request / Test 完整 JS 腳本沙箱 (用宣告式 Post-Response 規則替代)
- 多 workspace / 多帳號 / 權限分級
- GraphQL / WebSocket / gRPC
- 雲端同步、分享連結
- Mock server / Monitor

---

## 2. 技術棧

| 類別 | 選擇 |
|---|---|
| 框架 | Nuxt 4 (SSR + server routes) |
| 語言 | TypeScript |
| UI | `@nuxt/ui` v4 + Tailwind v4 |
| Icon | `@iconify-json/lucide` |
| 主題 | `@nuxt/ui` 內建 color mode (light / dark) |
| 資料庫 | SQLite via `better-sqlite3` |
| 認證 | 共用帳密 → JWT (httpOnly cookie) |
| 請求發送 | server 端 `ofetch` / `$fetch` |
| 樹狀拖拉 | `vue-draggable-plus` |
| Lint | `@nuxt/eslint` |
| 套件管理 | `pnpm` |

---

## 3. 專案結構

```
ss-api-tool/
├── app/
│   ├── app.vue
│   ├── app.config.ts            # @nuxt/ui theme primary 色等
│   ├── assets/css/main.css
│   ├── layouts/
│   │   ├── auth.vue             # 登入頁版面
│   │   └── default.vue          # 主版面 (頂部 nav + 內容)
│   ├── pages/
│   │   ├── index.vue            # 專案列表
│   │   ├── login.vue
│   │   └── projects/[id].vue    # 主工作畫面
│   ├── components/
│   │   ├── project/
│   │   │   ├── ProjectTree.vue          # 左側 folder / api 樹
│   │   │   ├── ProjectTreeNode.vue
│   │   │   ├── EnvironmentSwitcher.vue
│   │   │   ├── EnvironmentEditor.vue    # Modal
│   │   │   ├── ImportExportMenu.vue
│   │   │   └── VariablesPanel.vue       # 右側變數面板
│   │   ├── api/
│   │   │   ├── ApiEditor.vue            # 中央 method+url+tabs
│   │   │   ├── ApiParamsTab.vue
│   │   │   ├── ApiHeadersTab.vue
│   │   │   ├── ApiBodyTab.vue
│   │   │   ├── ApiAuthTab.vue
│   │   │   ├── ApiPostResponseTab.vue   # 變數提取規則
│   │   │   ├── ResponsePanel.vue
│   │   │   └── KeyValueTable.vue        # 共用 K/V 編輯器
│   │   └── common/AppHeader.vue
│   ├── composables/
│   │   ├── useProject.ts
│   │   ├── useApi.ts
│   │   ├── useEnvironment.ts
│   │   ├── useVariableResolver.ts       # {{var}} 替換邏輯
│   │   └── useSendRequest.ts            # 呼叫 /api/send
│   ├── middleware/auth.global.ts        # 未登入跳 /login
│   └── utils/
│       ├── postman-import.ts            # Postman v2.1.0 → 內部格式
│       └── postman-export.ts            # 反向
├── server/
│   ├── api/
│   │   ├── auth/login.post.ts
│   │   ├── auth/logout.post.ts
│   │   ├── auth/me.get.ts
│   │   ├── projects/index.get.ts
│   │   ├── projects/index.post.ts
│   │   ├── projects/[id].get.ts
│   │   ├── projects/[id].patch.ts
│   │   ├── projects/[id].delete.ts
│   │   ├── projects/[id]/tree.get.ts           # 一次拿 folder + api 樹
│   │   ├── projects/[id]/import.post.ts        # 上傳 Postman JSON
│   │   ├── projects/[id]/export.get.ts
│   │   ├── folders/index.post.ts
│   │   ├── folders/[id].patch.ts
│   │   ├── folders/[id].delete.ts
│   │   ├── folders/reorder.post.ts             # 拖拉後一次更新 sort + parent
│   │   ├── apis/index.post.ts
│   │   ├── apis/[id].get.ts
│   │   ├── apis/[id].patch.ts
│   │   ├── apis/[id].delete.ts
│   │   ├── environments/index.get.ts
│   │   ├── environments/index.post.ts
│   │   ├── environments/[id].patch.ts
│   │   ├── environments/[id].delete.ts
│   │   ├── environments/[id]/activate.post.ts
│   │   ├── environments/[id]/vars.patch.ts     # 批次更新變數
│   │   └── send.post.ts                        # proxy 發送
│   ├── db/
│   │   ├── client.ts                   # better-sqlite3 連線單例
│   │   ├── migrate.ts                  # 啟動時跑 migrations
│   │   └── migrations/
│   │       └── 001_init.sql
│   ├── middleware/auth.ts              # 驗 JWT (排除 /api/auth/login)
│   └── utils/
│       ├── jwt.ts
│       ├── auth-resolver.ts            # 計算 api 實際 auth (繼承)
│       ├── variable-resolver.ts        # 後端版 {{var}} 替換
│       ├── post-response.ts            # 套用提取規則寫回變數
│       └── postman-parser.ts
├── data/                               # 執行時建立
│   └── app.db
├── nuxt.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

---

## 4. 資料模型 (SQLite)

```sql
CREATE TABLE projects (
  id           TEXT PRIMARY KEY,         -- nanoid
  name         TEXT NOT NULL,
  description  TEXT,
  default_auth_json TEXT,                -- JSON, 預設認證
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE TABLE folders (
  id           TEXT PRIMARY KEY,
  project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  parent_id    TEXT REFERENCES folders(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  sort         INTEGER NOT NULL DEFAULT 0,
  auth_json    TEXT,                     -- null = 繼承父層
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);
CREATE INDEX idx_folders_project ON folders(project_id, parent_id, sort);

CREATE TABLE apis (
  id           TEXT PRIMARY KEY,
  project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  folder_id    TEXT REFERENCES folders(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  method       TEXT NOT NULL,            -- GET/POST/PUT/PATCH/DELETE/HEAD/OPTIONS
  url          TEXT NOT NULL,
  headers_json TEXT NOT NULL DEFAULT '[]', -- [{key,value,enabled,description}]
  query_json   TEXT NOT NULL DEFAULT '[]',
  body_type    TEXT NOT NULL DEFAULT 'none', -- none|raw|json|form-data|x-www-form-urlencoded
  body_json    TEXT,                     -- raw: string; form: [{key,value,enabled,type}]
  auth_json    TEXT,                     -- null = 繼承
  post_response_rules_json TEXT NOT NULL DEFAULT '[]',
  sort         INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);
CREATE INDEX idx_apis_project ON apis(project_id, folder_id, sort);

CREATE TABLE environments (
  id           TEXT PRIMARY KEY,
  project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,
  is_active    INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);
CREATE INDEX idx_env_project ON environments(project_id);

CREATE TABLE env_vars (
  id              TEXT PRIMARY KEY,
  environment_id  TEXT NOT NULL REFERENCES environments(id) ON DELETE CASCADE,
  key             TEXT NOT NULL,
  value           TEXT NOT NULL DEFAULT '',
  enabled         INTEGER NOT NULL DEFAULT 1,
  secret          INTEGER NOT NULL DEFAULT 0  -- 1 = UI 遮罩顯示
);
CREATE UNIQUE INDEX idx_env_vars_unique ON env_vars(environment_id, key);

CREATE TABLE project_vars (
  id           TEXT PRIMARY KEY,
  project_id   TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  key          TEXT NOT NULL,
  value        TEXT NOT NULL DEFAULT '',
  enabled      INTEGER NOT NULL DEFAULT 1,
  secret       INTEGER NOT NULL DEFAULT 0
);
CREATE UNIQUE INDEX idx_project_vars_unique ON project_vars(project_id, key);
```

> 每個 project 同時只有一個 environment `is_active = 1`，切換時用 transaction 清掉舊的再設新的。

---

## 5. 核心型別 (TypeScript)

```ts
type AuthConfig =
  | { type: 'none' }
  | { type: 'inherit' }
  | { type: 'bearer'; token: string }
  | { type: 'basic'; username: string; password: string }
  | { type: 'apikey'; key: string; value: string; in: 'header' | 'query' }

type KeyValue = {
  key: string
  value: string
  enabled: boolean
  description?: string
}

type BodyType = 'none' | 'raw' | 'json' | 'form-data' | 'x-www-form-urlencoded'

type PostResponseRule = {
  id: string
  source: 'body' | 'header' | 'cookie'
  path: string          // body: JSONPath; header/cookie: 欄位名
  target: string        // 變數 key
  scope: 'environment' | 'project'
  enabled: boolean
}

type SendRequest = {
  apiId: string         // server 端用來查 post_response_rules 並寫變數
  method: string
  url: string
  headers: KeyValue[]
  query: KeyValue[]
  bodyType: BodyType
  body: string | KeyValue[] | null
  auth: AuthConfig      // 已解析 (繼承後的)
}

type SendResponse = {
  status: number
  statusText: string
  headers: Record<string, string>
  body: string          // 永遠回字串, 前端再判斷型別
  contentType: string
  durationMs: number
  sizeBytes: number
  appliedVars: { target: string; value: string; scope: string }[]  // 提示提取結果
}
```

---

## 6. 主要流程

### 6.1 認證
- env: `AUTH_USER`, `AUTH_PASS`, `JWT_SECRET`
- `POST /api/auth/login` 比對後簽 JWT，set-cookie `auth_token` (httpOnly, sameSite=lax, 7 天)
- server middleware 對 `/api/**` (除 login) 驗 cookie；前端 `auth.global.ts` 對未登入導向 `/login`

### 6.2 變數替換
- `{{var}}` 語法
- 解析優先序：當前 active environment → project 變數 → 留原字串
- 套用範圍：url、query value、header value、body (string 或 K/V value)、auth 欄位

### 6.3 Auth 繼承
`resolveAuth(api)` 邏輯：
1. 若 `api.auth.type !== 'inherit'` → 用 api 自己的
2. 往上找 folder，第一個非 `inherit` 為止
3. 都沒有 → 用 `project.default_auth_json`
4. 都沒有 → `{ type: 'none' }`

最終 auth 再做變數替換後，由 server 組成 header / query。

### 6.4 送請求 (`POST /api/send`)
1. 前端把當前編輯狀態 (可能未存) 整包送過來 + `apiId`
2. server 用解析後的 auth/headers/query/body 用 `ofetch.raw()` 發出
3. 量測耗時、計算 size
4. 取回 response 後，讀 DB 的 `post_response_rules_json`，套用 → 寫 `env_vars` / `project_vars` (upsert)
5. 回傳 `SendResponse`，前端刷新右側變數面板

### 6.5 Post-Response 變數提取
- body 規則用簡易 JSONPath：支援 `a.b.c`、`a[0].b`、`*.id`，不支援 filter expression (第一版夠用)
- header / cookie 規則用大小寫不敏感 key 匹配
- 規則失敗 (路徑找不到) → 跳過該條，UI 在 `appliedVars` 顯示警告，不擋整個請求

### 6.6 Postman v2.1.0 匯入
- 上傳 `.json` → 解析 `info.name` 建 project
- 遞迴 `item[]`：有 `request` → API；只有 `item` → folder
- `request.url.raw` 取 url；`request.url.query` → query K/V
- `request.header[]` → headers K/V
- `request.body.mode` 對應：`raw` (+ language `json` → bodyType=json)、`formdata`、`urlencoded`
- `request.auth` → 對應 AuthConfig；找不到對應就存 `none`
- `variable[]` (collection 層) → project_vars
- `event[]` (test / pre-request script) → **忽略**，UI 跳提示「該 API 含腳本，未匯入」
- 同檔案內 `{{var}}` 原樣保留

### 6.7 匯出
- 反向組裝成 v2.1.0 schema 並下載 `.json`
- post_response_rules 不在 Postman 標準，匯出時轉成 test script 註解 (best-effort，僅供參考)

---

## 7. UI 規劃

### 7.1 主題與風格
- 直接複製 `es-gonuxt/ES_CMS_CLIENT` 的 `app.config.ts`、`assets/css/main.css`、`nuxt.config.ts` 的 ui / colorMode 設定
- 頂部右側放 color mode 切換 (沿用 `UColorModeButton`)
- 配色 primary 用同一組

### 7.2 主工作畫面 `pages/projects/[id].vue`

```
┌─────────────────────────────────────────────────────────────────┐
│ AppHeader  [ProjectName ▾] [Env: Dev ▾] [Import] [Export] [👤] │
├──────────────┬──────────────────────────────────┬───────────────┤
│ ProjectTree  │ ApiEditor                        │ Variables     │
│              │ ┌──────────────────────────────┐ │ Panel         │
│ ▾ Public API │ │ POST ▾  {{host}}/api/login   │ │               │
│   • login    │ │              [Send]          │ │ [Env vars]    │
│   • logout   │ ├──────────────────────────────┤ │  jwtToken ••• │
│ ▾ Admin      │ │ Params Headers Body Auth     │ │  UserId   ... │
│   ▸ Users    │ │  Post-Response               │ │               │
│   ▸ Roles    │ │ [tab 內容]                    │ │ [Project vars]│
│              │ ├──────────────────────────────┤ │  host     ... │
│              │ │ Response                     │ │               │
│              │ │ 200 OK  132 ms  273 B        │ │               │
│              │ │ Body Headers Cookies         │ │               │
│              │ │ [JSON viewer]                │ │               │
│              │ └──────────────────────────────┘ │               │
└──────────────┴──────────────────────────────────┴───────────────┘
```

### 7.3 互動細節
- 左側樹：右鍵選單 (新增資料夾 / 新增 API / 重新命名 / 刪除 / 複製)；拖拉用 `vue-draggable-plus`，拖完 debounce 呼叫 `folders/reorder`
- 中央 method 下拉用 `USelect`；url 輸入框 monospace；偵測到 `{{var}}` 即時高亮已定義 / 未定義
- KeyValueTable：勾選 enable、`+` 新增列、空白列佔位 (Postman 體驗)
- Body JSON 用 `<textarea>` + 簡單格式化按鈕 (避免引入 monaco；後續視需求加)
- Response：status 用 `UBadge` 配色 (2xx 綠 / 3xx 藍 / 4xx 黃 / 5xx 紅)
- 右側變數面板：分組顯示 env / project；點擊變數可直接編輯；secret 預設遮罩
- 未存的 API 切換 tab 不掉資料；切換到別的 API 時，若有未存改動跳確認

---

## 8. API 端點摘要

| Method | Path | 說明 |
|---|---|---|
| POST | `/api/auth/login` | 帳密 → set cookie |
| POST | `/api/auth/logout` | 清 cookie |
| GET | `/api/auth/me` | 確認登入狀態 |
| GET | `/api/projects` | 列表 |
| POST | `/api/projects` | 建立 |
| GET | `/api/projects/:id` | 單筆 (含 default auth) |
| PATCH | `/api/projects/:id` | 改名 / 改 default auth |
| DELETE | `/api/projects/:id` | 刪除 (cascade) |
| GET | `/api/projects/:id/tree` | 一次拿樹狀 + 所有 env / vars (進入畫面用) |
| POST | `/api/projects/:id/import` | 上傳 Postman JSON |
| GET | `/api/projects/:id/export` | 下載 Postman JSON |
| POST | `/api/folders` | 建立 |
| PATCH | `/api/folders/:id` | 改名 / 改 auth |
| DELETE | `/api/folders/:id` | 刪除 |
| POST | `/api/folders/reorder` | 批次更新 parent + sort |
| POST | `/api/apis` | 建立 |
| GET | `/api/apis/:id` | 詳細 |
| PATCH | `/api/apis/:id` | 更新 (含 post_response_rules) |
| DELETE | `/api/apis/:id` | 刪除 |
| GET | `/api/environments?projectId=` | 列表 |
| POST | `/api/environments` | 建立 |
| PATCH | `/api/environments/:id` | 改名 |
| DELETE | `/api/environments/:id` | 刪除 |
| POST | `/api/environments/:id/activate` | 切為當前 |
| PATCH | `/api/environments/:id/vars` | 批次 upsert 變數 |
| POST | `/api/send` | proxy 發送 + 套用提取規則 |

---

## 9. 部署

- `pnpm build` → `.output/` (Nuxt 預設 Node preset)
- Dockerfile (`node:22-alpine`)：copy `.output`、`data/` volume、`CMD ["node", ".output/server/index.mjs"]`
- env：`AUTH_USER`、`AUTH_PASS`、`JWT_SECRET`、`PORT` (預設 3000)、`DB_PATH` (預設 `./data/app.db`)
- 啟動時自動跑 migrations

---

## 10. 實作里程碑

| 階段 | 內容 | 完成標準 |
|---|---|---|
| M1 骨架 | 初始化 Nuxt 4、套用 ES_CMS 風格、登入頁可用、SQLite + migrations | 用共用帳密登入後看到空 `/` |
| M2 Project CRUD | 專案列表、新增 / 改 / 刪、進入主畫面 (空狀態) | 可建立並進入 project |
| M3 樹狀 + API CRUD | folder / api 樹、KeyValueTable、編輯器 tabs (Params / Headers / Body / Auth)、儲存 | 可手動建一條 GET 並存檔 |
| M4 Send + Response | `/api/send`、變數替換、auth 繼承解析、Response panel | 可發 request 並看到 response |
| M5 Environment | env 切換、變數面板、editor modal | 可切 env 並重發看到 url 改變 |
| M6 Post-Response | 規則 tab、JSONPath 提取、寫回變數 | 登入 API 可自動把 token 寫進 jwtToken |
| M7 匯入 / 匯出 | 上傳 Postman JSON 建 project、匯出 | 可匯入 `Dachshund.postman_collection.json` 並正常使用 |
| M8 打磨 + 部署 | 拖拉排序、亮暗主題確認、Dockerfile、README | 容器跑起來團隊可用 |

---

## 11. 後續可擴充 (第二版以後)

- 請求歷史 + diff
- Pre-request / Test 完整腳本 (考慮 `quickjs-emscripten` 沙箱)
- WebSocket / SSE
- 團隊多帳號 + 權限
- 變數版本控管 / 匯出時加密
- 介接 git (collection 存成 yaml 進版控)
