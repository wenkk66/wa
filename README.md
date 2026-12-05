# 光影归档 · Cloudflare + Telegram Bot 图库与文件下载站

基于 **Next.js + Cloudflare Workers/Pages + KV/R2 + Telegram Bot** 的无服务器影像与文件归档下载网站。管理员在 Telegram Bot 中发送图片或任意文件，自动保存至 Cloudflare 存储空间；网站端提供纯净的画廊浏览、大图查看与原文件一键下载。

> 仓库不包含 `wrangler.toml` 与任何真实密钥，所有存储绑定和变量均在部署后的 Cloudflare 控制台直接配置。

---

## 快速部署步骤

1. **推送代码到 GitHub**：确保 `package.json`、`worker.ts`、`app`、`functions` 位于仓库最外层。
2. **在 Cloudflare 连接 GitHub 仓库**：
   - **构建命令**：`npm run build:cf`
   - **部署命令**：`npx wrangler deploy worker.ts --assets=./out --compatibility-date=2025-05-01 --name=你的Worker名称`
   - **根目录**：留空
3. **在 Cloudflare 控制台添加绑定与变量**（详见 [ENVIRONMENT.md](./ENVIRONMENT.md)）：
   - **绑定**：添加 KV 命名空间绑定，变量名填 `MEDIA_KV`（**免费免信用卡**；若使用 R2 则绑定 `MEDIA_BUCKET`）。
   - **变量和机密**：填入 `NODE_VERSION=20`、`TELEGRAM_BOT_TOKEN`、`TELEGRAM_WEBHOOK_SECRET`、`TELEGRAM_ADMIN_IDS`、`ADMIN_PASSCODE`。
4. **绑定 Telegram Webhook**：部署完成后调用 Telegram `setWebhook` 接口指向 `https://<你的域名>/api/telegram/webhook`。
