# 光影归档 · Cloudflare Pages + Functions + KV/R2 + Telegram Bot

基于 **Next.js + Cloudflare Pages Functions + Cloudflare KV / R2 + Telegram Bot** 的无服务器影像与文件归档下载网站。管理员在 Telegram Bot 中发送图片或任意文件，自动保存至 Cloudflare 存储空间；网站端提供纯净的画廊浏览、大图查看与原文件一键下载体验。

> **免信用卡说明**：如果没有信用卡无法开通 Cloudflare R2，可直接使用 **Cloudflare Workers KV**（完全免费、无需绑定任何信用卡，单文件上限 25MB、总容量 1GB），后端已自动兼容 `MEDIA_KV` 与 `MEDIA_BUCKET`（R2）。

---

## GitHub → Cloudflare Pages 部署流程

1. **推送代码到 GitHub**（`.gitignore` 已自动排除 `.env*` 与本地测试数据，无任何真实变量入库）：
   ```bash
   git init
   git add .
   git commit -m "feat: telegram gallery"
   git branch -M main
   git remote add origin https://github.com/<用户名>/<仓库名>.git
   git push -u origin main
   ```
2. **创建存储空间（二选一）**：
   - **免信用卡推荐（Cloudflare KV）**：在 Cloudflare 控制台 **Storage & Databases → KV** 创建一个 Namespace（如 `media-archive`）。
   - **有信用卡/PayPal（Cloudflare R2）**：在 **R2 Object Storage** 创建一个 Bucket。
3. **Cloudflare Pages 连接 GitHub**：
   - **Build command**：`npm run build:cf`
   - **Build output directory**：`out`
4. **在 Cloudflare Pages 控制台配置绑定与环境变量**（详见 [ENVIRONMENT.md](./ENVIRONMENT.md)）：
   - **KV namespace binding**（免信用卡）：变量名填 `MEDIA_KV`，关联你创建的 KV Namespace。（若使用 R2，则改为在 R2 bucket binding 中绑定变量名 `MEDIA_BUCKET`）。
   - **Environment variables**：添加 `NODE_VERSION=20`、`TELEGRAM_BOT_TOKEN`、`TELEGRAM_WEBHOOK_SECRET`、`TELEGRAM_ADMIN_IDS`、`ADMIN_PASSCODE`。
5. **重新部署并绑定 Telegram Webhook**：在 Pages 控制台触发一次 Retry deployment，随后调用 Telegram `setWebhook` API 指向 `https://<你的域名>/api/telegram/webhook` 即可开始使用。
