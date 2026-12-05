# 光影归档 · Cloudflare + Telegram Bot 图库与文件下载站

基于 **Next.js + Cloudflare Workers + KV/R2 + Telegram Bot** 的无服务器影像与文件归档下载网站。管理员在 Telegram Bot 中发送图片或任意文件，自动保存至 Cloudflare 存储空间；网站端提供纯净的画廊浏览、大图查看与原文件一键下载。

> 仓库不包含 `wrangler.toml` 与任何真实密钥，所有存储绑定和变量均在 Cloudflare 控制台配置；内置部署脚本会自动保留后台变量并重新绑定 KV，推送更新不会再丢失配置。

---

## 快速部署步骤

1. **推送代码到 GitHub**（确保 `package.json`、`worker.ts`、`app`、`functions` 位于仓库最外层）。
2. **创建 KV 存储（免费免信用卡）**：在 Cloudflare 控制台「存储和数据库 → KV」创建一个命名空间，并复制它的 **ID**。
3. **配置 Cloudflare 构建与部署（设置 → 构建）**：
   - **构建命令**：`npm run build:cf`
   - **部署命令**：`npm run deploy:cf -- --name=你的项目名称`
   - **根目录**：留空
   - **构建变量**：添加 `NODE_VERSION=20` 与 `MEDIA_KV_ID=<刚才复制的KV命名空间ID>`
4. **添加运行时变量（设置 → 变量和机密）**（详见 [ENVIRONMENT.md](./ENVIRONMENT.md)）：
   - 全部选为「机密（Secret）」类型添加：`TELEGRAM_BOT_TOKEN`、`TELEGRAM_WEBHOOK_SECRET`、`TELEGRAM_ADMIN_IDS`、`ADMIN_PASSCODE`。
5. **验证并绑定 Webhook**：部署后在浏览器访问 `https://<你的域名>/api/telegram/webhook` 确认 `"configured": true`，再调用 Telegram `setWebhook` 绑定该地址。
