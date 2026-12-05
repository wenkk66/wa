# 环境变量与 Cloudflare 部署配置说明 (`ENVIRONMENT.md`)

所有敏感变量、KV 命名空间 ID 与存储绑定均仅配置在 **Cloudflare 控制台**中，**GitHub 仓库内不保存 `wrangler.toml` 与任何真实变量值**。

---

## 一、为什么直接用 `npx wrangler deploy` 会清空变量和绑定？

在 Cloudflare Workers 中，每次执行普通的 `npx wrangler deploy` 都会把后台手动添加的**纯文本环境变量**和 **KV/R2 绑定**覆盖清空。

因此本项目内置了 `npm run deploy:cf` 部署脚本：
1. 自动开启 `--keep-vars` 与 `keep_vars: true`，**永久保留你在 Cloudflare 后台填写的运行时环境变量与机密**。
2. 自动读取你在 Cloudflare「构建变量」里填写的 `MEDIA_KV_ID`，**每次推送代码自动重新绑定 `MEDIA_KV`，再也不会丢失**。

---

## 二、Cloudflare 构建与部署配置（设置 → 构建）

| 设置项 | 填写值 | 说明 |
| :--- | :--- | :--- |
| **构建命令** | `npm run build:cf` | 导出前端静态网页至 `out` 目录 |
| **部署命令** | `npm run deploy:cf -- --name=你的项目名称` | 把 `你的项目名称` 换成当前 Worker 页面左上角的项目名 |
| **根目录** | **留空** | 代码位于仓库最外层时留空 |

### 在「构建 → 变量和机密（Build variables）」中添加：

| 变量名 | 填写值 | 说明 |
| :--- | :--- | :--- |
| `NODE_VERSION` | `20` | 构建环境 Node.js 版本 |
| `MEDIA_KV_ID` | 你的 KV 命名空间 ID | 在 Cloudflare 左侧「存储和数据库 → KV」中复制该命名空间的 ID（**免费免信用卡**，每次推代码都会自动绑定为 `MEDIA_KV`） |

> 如果以后开通了 R2，可把 `MEDIA_KV_ID` 换成 `MEDIA_BUCKET_NAME`（填写 R2 存储桶名称），脚本会自动绑定为 `MEDIA_BUCKET`。

---

## 三、运行时环境变量（设置 → 变量和机密）

在当前项目的 **设置 → 变量和机密（Variables and Secrets）** 中添加以下 4 项（**建议全部选择「机密 / Secret」类型**）：

1. **`TELEGRAM_BOT_TOKEN`（必填）**：在 Telegram 找 `@BotFather` 发送 `/newbot` 创建机器人获得的令牌。
2. **`TELEGRAM_WEBHOOK_SECRET`（必填）**：自定义 32~64 位随机英文数字字符串（用于校验 Telegram Webhook 请求来源）。
3. **`TELEGRAM_ADMIN_IDS`（必填）**：允许上传图片/文件的管理员 Telegram 纯数字账号 ID（找 `@userinfobot` 获取，多个用英文逗号隔开）。
4. **`ADMIN_PASSCODE`（建议配置）**：保护管理接口的访问密码。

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
    "allowed_updates": ["message"]
  }'
```

---

## 五、Telegram Bot 管理员指令

- **直接发送图片或文件**：自动保存至存储空间并在网站展示（附言中的 `#分类名` 会自动作为分类标签）。
- **`/list`**：查看最近上传的 10 个文件及其 `Key`。
- **`/delete <key>`**：删除指定文件。
- **`/help`**：查看指令说明。
