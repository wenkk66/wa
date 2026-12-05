# 环境变量与 Cloudflare Pages 配置说明 (`ENVIRONMENT.md`)

所有敏感变量与 R2 存储桶绑定均在 **Cloudflare Pages 控制台**中配置，**无需在 GitHub 仓库中保存 `wrangler.toml` 或任何真实变量值**。

---

## 一、Cloudflare Pages 构建设置

在 Cloudflare Dashboard 连接 GitHub 仓库后，构建参数填写如下：

| 设置项 | 填写值 | 说明 |
| :--- | :--- | :--- |
| **Framework preset** | `None` | 使用自定义静态导出命令并保留 `/functions` |
| **Build command** | `npm run build:cf` | 导出前端静态文件至 `out/`，并自动启用 `/functions/api/*` |
| **Build output directory** | `out` | 静态输出目录 |
| **Root directory** | `/`（留空） | 仓库根目录 |

---

## 二、R2 存储桶绑定（Cloudflare 控制台设置）

1. 在 Cloudflare Dashboard → **R2 Object Storage** 创建一个存储桶（桶名可自定，例如 `my-media-bucket`）。
2. 进入你的 Pages 项目 → **Settings** → **Functions** → **R2 bucket bindings**（或 **Bindings** → **Add** → **R2 bucket**）。
3. 为 **Production**（以及需要的 **Preview**）环境添加绑定：

| Variable name（变量名） | R2 bucket（存储桶） | 说明 |
| :--- | :--- | :--- |
| `MEDIA_BUCKET` | 选择你创建的 R2 存储桶 | 必须严格命名为 `MEDIA_BUCKET`，用于保存文件及元数据 |

---

## 三、环境变量配置（Cloudflare 控制台 Settings → Environment variables）

建议以下变量均选择 **Encrypt（加密为 Secret）**，配置完成后重新触发一次部署生效。

### 1. `TELEGRAM_BOT_TOKEN`（必填 · Secret）
- **说明**：Telegram Bot API Token，用于拉取管理员发送的原图/文件流并回复上传结果。
- **获取方式**：在 Telegram 中联系 `@BotFather`，发送 `/newbot` 创建机器人获取。
- **格式示例**：`1234567890:AAHxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx`

### 2. `TELEGRAM_WEBHOOK_SECRET`（必填 · Secret）
- **说明**：Webhook 请求校验密钥。服务端通过常量时间比对验证请求头 `X-Telegram-Bot-Api-Secret-Token`，防止未授权请求。
- **生成方式**：任意 32~64 位随机字符串（仅含字母、数字、`_`、`-`），例如运行 `openssl rand -hex 24`。
- **注意**：后续调用 Telegram `setWebhook` 时，`secret_token` 参数必须与此值完全一致。

### 3. `TELEGRAM_ADMIN_IDS`（必填 · Text / Secret）
- **说明**：允许通过 Bot 上传图片、文件及执行管理命令的 Telegram 用户数字 ID 白名单。
- **获取方式**：在 Telegram 中向 `@userinfobot` 发送任意消息查看 `Id`。
- **格式示例**：单个管理员填 `123456789`；多个管理员用英文逗号分隔：`123456789,987654321`（不要加空格或 `@`）。

### 4. `ADMIN_PASSCODE`（建议配置 · Secret）
- **说明**：用于保护 `POST /api/media` 与 `DELETE /api/media/[key]` 管理接口的访问密码。

### 5. `NODE_VERSION`（可选 · Build Variable）
- **说明**：指定构建环境 Node.js 版本，建议填写 `20`。

---

## 四、注册 Telegram Bot Webhook

Cloudflare Pages 部署完成并配置好以上绑定与环境变量后，在本地终端执行一次以下命令：

```bash
curl -X POST "https://api.telegram.org/bot<你的TELEGRAM_BOT_TOKEN>/setWebhook" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://<你的Pages域名>/api/telegram/webhook",
    "secret_token": "<你的TELEGRAM_WEBHOOK_SECRET>",
    "allowed_updates": ["message"]
  }'
```

---

## 五、Telegram Bot 可用指令

- **直接发送图片或文件**：自动保存至 Cloudflare R2 并在网站展示（附言中的 `#分类名称` 会自动识别为分类标签）。
- **`/list`**：查看 R2 中最近归档的 10 个文件与对应的 `Key`。
- **`/delete <key>`**：从 R2 存储空间永久删除指定文件。
- **`/help`**：查看使用说明。
