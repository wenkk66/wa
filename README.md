# 光影归档 · Cloudflare Pages + Functions + R2 + Telegram Bot

基于 **Next.js + Cloudflare Pages Functions + Cloudflare R2 + Telegram Bot** 的无服务器影像与文件归档下载网站。管理员在 Telegram Bot 中发送图片或任意文件，自动保存至 R2 存储空间；网站端提供纯净的画廊浏览、大图查看与原文件一键下载体验。

> 仓库内不包含任何真实环境变量或 `wrangler.toml` 硬编码配置，所有变量与 R2 绑定均在部署到 Cloudflare Pages 后于控制台配置。

---

## 目录结构

```text
├── app/                     # Next.js 页面与本地开发调试接口
├── components/              # 纯净画廊展示与大图预览组件
├── functions/               # Cloudflare Pages Functions（边缘 API）
│   ├── _types.ts            # PagesFunction 与 R2Bucket 类型定义
│   ├── _shared.ts           # 密钥校验、路径过滤与元数据映射
│   └── api/
│       ├── media.ts         # GET 列表 / POST 上传
│       ├── media/[key].ts   # GET 预览与原文件强制下载 / DELETE 删除
│       ├── admin/auth.ts    # 管理接口鉴权
│       └── telegram/
│           └── webhook.ts   # Telegram Bot Webhook 入口
├── scripts/
│   └── build-cf-pages.mjs   # Cloudflare Pages 静态导出脚本（输出至 out/）
├── .env.example             # 环境变量模板（仅占位符，无敏感值）
└── ENVIRONMENT.md           # 环境变量与 R2 绑定详细说明
```

---

## GitHub → Cloudflare Pages 部署流程

1. **推送代码到 GitHub**（`.gitignore` 已自动忽略 `.env*` 与本地测试数据）：
   ```bash
   git init
   git add .
   git commit -m "feat: telegram r2 gallery"
   git branch -M main
   git remote add origin https://github.com/<用户名>/<仓库名>.git
   git push -u origin main
   ```
2. **创建 Cloudflare R2 存储桶**：在 Cloudflare 控制台创建一个 R2 Bucket（名称自定）。
3. **Cloudflare Pages 连接 GitHub**：
   - **Build command**：`npm run build:cf`
   - **Build output directory**：`out`
4. **在 Cloudflare Pages 控制台配置绑定与变量**（详见 [ENVIRONMENT.md](./ENVIRONMENT.md)）：
   - **R2 bucket binding**：变量名填 `MEDIA_BUCKET`，关联你创建的 R2 存储桶。
   - **Environment variables**：添加 `NODE_VERSION=20`、`TELEGRAM_BOT_TOKEN`、`TELEGRAM_WEBHOOK_SECRET`、`TELEGRAM_ADMIN_IDS`、`ADMIN_PASSCODE`。
5. **重新部署并绑定 Telegram Webhook**：在 Pages 控制台触发一次 Retry deployment，随后调用 Telegram `setWebhook` API 指向 `https://<你的域名>/api/telegram/webhook` 即可开始使用。
