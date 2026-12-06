# 环境变量与 Cloudflare 部署配置说明 (`ENVIRONMENT.md`)

所有敏感变量、KV 命名空间 ID 与存储绑定均仅配置在 **Cloudflare 控制台**中，**GitHub 仓库内不保存 `wrangler.toml` 与任何真实变量值**。

---

## 一、为什么推送代码后变量和 KV 绑定会消失？

在 Cloudflare Workers 构建部署中，如果后台「部署命令」仍然填的是 `npx wrangler deploy`：
- 它**不会保留**你在网页后台手动添加的普通变量和 `MEDIA_KV` 存储绑定，每次推代码都会被清空。
- 即使你填写了变量，如果填在「构建变量」里而没有同步，Worker 运行时也读不到。

因此本项目内置了 `npm run deploy:cf` 部署脚本：
1. 自动开启 `--keep-vars` 与 `keep_vars: true`，**永久保留控制台「设置 → 变量和机密」里的已有运行时配置**。
2. 自动读取「构建变量」里的 `MEDIA_KV_ID`，**每次推送代码自动重新绑定 `MEDIA_KV`**。
3. 如果你在「构建变量」里同时填写了 `TELEGRAM_*` 和 `ADMIN_PASSCODE`，脚本也会自动把它们加密同步为 Worker 运行时机密（Secrets），**彻底避免变量丢失**。

---

## 二、Cloudflare 构建与部署配置（设置 → 构建）

> **关键检查**：务必把「部署命令」从默认的 `npx wrangler deploy` 改成下面这一行！

| 设置项 | 填写值 | 说明 |
| :--- | :--- | :--- |
| **构建命令** | `npm run build:cf` | 导出前端静态网页至 `out` 目录 |
| **部署命令** | `npm run deploy:cf -- --name=你的项目名称` | 把 `你的项目名称` 换成当前 Worker 页面左上角的项目名（如 `wa`） |
| **根目录** | **留空** | 代码位于仓库最外层时留空 |

### 在「设置 → 构建 → 变量和机密」中添加（推荐全部放这里，推代码自动同步）：

| 变量名 | 填写值 | 说明 |
| :--- | :--- | :--- |
| `NODE_VERSION` | `20` | 构建环境 Node.js 版本 |
| `MEDIA_KV_ID` | 你的 KV 命名空间 ID | 在 Cloudflare 左侧「存储和数据库 → KV」中复制该命名空间的 ID（**免费免信用卡**，每次推代码都会自动绑定为 `MEDIA_KV`） |
| `TELEGRAM_BOT_TOKEN` | Bot 令牌 | 在 Telegram 找 `@BotFather` 获取（建议点选「机密」） |
| `TELEGRAM_WEBHOOK_SECRET` | 自定义随机字符串 | 32~64 位英文数字字符串（建议点选「机密」） |
| `TELEGRAM_ADMIN_IDS` | 管理员数字 ID | 找 `@userinfobot` 获取纯数字 ID，多个用英文逗号隔开 |
| `ADMIN_PASSCODE` | 自定义管理密码 | 保护后台上传/删除接口（建议点选「机密」） |

> 如果以后开通了 R2，可把 `MEDIA_KV_ID` 换成 `MEDIA_BUCKET_NAME`（填写 R2 存储桶名称），脚本会自动绑定为 `MEDIA_BUCKET`。

---

## 三、运行时环境变量（设置 → 变量和机密）

如果你不放在「构建变量」中，也可以在 **设置 → 变量和机密（Variables and Secrets）** 中添加 `TELEGRAM_BOT_TOKEN`、`TELEGRAM_WEBHOOK_SECRET`、`TELEGRAM_ADMIN_IDS`、`ADMIN_PASSCODE`（**请全部选择「机密 / Secret」类型**）。只要「部署命令」已改成 `npm run deploy:cf -- --name=你的项目名称`，它们同样会被永久保留。


---

## 四、检查状态与绑定 Telegram Webhook

1. 部署完成后，直接用浏览器打开：
   `https://<你的Cloudflare域名>/api/telegram/webhook`
   确认返回的 JSON 中 `"configured": true` 且 `"storage": "kv"`（或 `"r2"`）。
2. 在终端执行一次以下命令完成 Bot 绑定：

```bash
curl -X POST "https://api.telegram.org/bot<你的TELEGRAM_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://<你的Cloudflare域名>/api/telegram/webhook",
    "secret_token": "<你的TELEGRAM_WEBHOOK_SECRET>",
    "allowed_updates": ["message", "callback_query"]
  }'
```

---

## 五、Telegram Bot 管理员功能与指令

- **`/start` 或 `/menu`**：呼出底部常驻管理键盘菜单（上传文件、添加链接、资源列表、品牌分类、搜索资源、存储统计）。
- **上传工具与驱动文件**：点击底部「📤 上传文件」后向 Bot 发送安装包或刷机包（支持 Magisk/KernelSU/APatch、各品牌线刷工具、远程控制软件 APK/EXE/ZIP 等；不接收压缩相册图），上传后自动在前端展示并提供下载按钮。
- **添加品牌驱动与工具外链**：点击底部「🔗 添加链接」（或发送 `/link`），支持一步发送 `小米官方USB驱动 | https://example.com/xiaomi.zip #小米/红米驱动`，或先发送 `https://...` 链接再按提示输入前端展示名称与品牌分类。
- **帖子内联编辑按钮**：每条资源卡片下方自带「⬇️ 下载文件 / 🔗 打开下载链接」「👁 前端查看」「✏️ 修改名称」「🏷 修改分类」「📝 修改说明」「🔗 修改链接（外链专属）」「🗑 删除资源」，可随时修改前端展示名称、品牌归类与外链地址。
- **回复帖子卡片**：也可直接引用回复 Bot 发出的帖子卡片并输入 `新名称 #新分类` 快速修改。
- **`/list`、`/link`、`/categories`、`/stats`、`/search`、`/delete <key>`、`/cancel`、`/hide`**：资源管理与快捷控制指令。
