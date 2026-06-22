// pm2 config — fork mode (單一 process，不開 cluster)
module.exports = {
    apps: [
        {
            name: 'ss-api-tool',
            script: './.output/server/index.mjs',
            exec_mode: 'fork',
            instances: 1,
            max_memory_restart: '500M',
            env: {
                NODE_ENV: 'production',
                PORT: 3000,
                DB_PATH: './data/app.db',
                // 帳號密碼與 JWT 簽章金鑰請在 ecosystem.config.local.cjs 或外部
                // env 檔覆寫，不要 commit 上 git。
                AUTH_USER: 'admin',
                AUTH_PASS: 'change-me',
                JWT_SECRET: 'change-me'
            }
        }
    ]
}
