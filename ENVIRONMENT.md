# 环境变量与 Cloudflare 部署配置说明 (`ENVIRONMENT.md`)

所有敏感变量与存储绑定均在 **Cloudflare 控制台**中配置，**无需在 GitHub 仓库中保存 `wrangler.toml` 或任何真实变量值**。

---

## 一、Cloudflare 构建与部署配置（新版合并后的 Workers 界面）

如果你在 Cloudflare 后台连接 GitHub 后看到的是带有「**构建命令** + **部署命令** + **根目录**」的界面，请按如下填写：

| 设置项 | 填写值 | 说明 |
| :--- | :--- | :--- |
| **构建命令** | `npm run build:cf` | 导出前端静态网页至 `out` 目录 |
| **部署命令** | `npx wrangler deploy worker.ts --assets=./out --compatibility-date=2025-05-01 --name=你的Worker名称` | 将 `worker.ts` 后端接口与 `out` 静态网页一同部署（请把 `你的Worker名称` 替换为你在 Cloudflare 页面左上角看到的当前项目名称） |
| **根目录** | **留空** | 代码位于仓库最外层时留空；若整个项目被包在子文件夹 `xxx` 内，才填 `xxx` |

---

## 二、免信用卡存储绑定（Cloudflare KV）

如果没有信用卡无法开通 R2，可以直接使用 **Cloudflare KV**（免费套餐包含，**完全无需绑卡**，单文件上限 25MB、总容量 1GB）：

1. 在 Cloudflare 控制台左侧 **存储和数据库 → KV** 创建一个命名空间（例如 `media-archive`）。
2. 进入你的项目 → **设置 → 绑定（Bindings） → 添加 → KV 命名空间**：
   - **变量名称**：`MEDIA_KV`
   - **KV 命名空间**：选择刚才创建的 `media-archive`

> 若以后开通了 R2，可改为添加 R2 存储桶绑定，变量名称填 `MEDIA_BUCKET`，后端会自动优先使用 R2。

---

## 三、环境变量配置（在 Cloudflare 控制台「变量和机密」中填写）

全部勾选加密为 **机密（Secret）**，保存后重新部署生效：

1. **`TELEGRAM_BOT_TOKEN`（必填）**：在 Telegram 找 `@BotFather` 发送 `/newbot` 创建机器人获得的令牌。
2. **`TELEGRAM_WEBHOOK_SECRET`（必填）**：自定义 32~64 位随机英文数字字符串（用于校验 Telegram Webhook 请求来源）。
3. **`TELEGRAM_ADMIN_IDS`（必填）**：允许上传图片/文件的管理员 Telegram 纯数字账号 ID（找 `@userinfobot` 获取，多个用英文逗号隔开）。
4. **`ADMIN_PASSCODE`（建议配置）**：保护管理接口的访问密码。
5. **`NODE_VERSION`（可选）**：构建环境 Node.js 版本，建议填 `20`。

---

## 四、绑定 Telegram Webhook

部署完成后，在本地终端或任意接口工具执行一次请求即可生效：

```bash
curl -X POST "https://api.telegram.org/bot<你的TELEGRAM_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://<你的Cloudflare访问域名>/api/telegram/webhook",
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
