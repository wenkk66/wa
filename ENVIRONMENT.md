# 环境变量与 Cloudflare 存储绑定配置说明 (`ENVIRONMENT.md`)

所有敏感变量与存储绑定均在 **Cloudflare Pages 控制台**中配置，**无需在 GitHub 仓库中保存任何真实变量值或 `wrangler.toml`**。

---

## 一、没有信用卡？直接使用 Cloudflare KV（完全免费 · 无需绑卡）

由于 Cloudflare R2 开通前需要验证信用卡或 PayPal，如果你没有信用卡，**本项目已原生兼容 Cloudflare Workers KV**！

- **无需信用卡**：在 Cloudflare 免费套餐内即可直接创建 KV，不需要任何支付方式。
- **免费额度**：总容量 **1 GB**、单文件上限 **25 MB**（完整覆盖 Telegram Bot API 的 20 MB 文件下载上限）、每日 10 万次读取与 1,000 次写入。
- **零代码改动**：后端 `/functions` 会自动检测绑定——有 `MEDIA_BUCKET` 用 R2，没有则自动使用 `MEDIA_KV`！

### 绑定 KV 存储步骤（免信用卡）
1. 登录 [Cloudflare Dashboard](https://dash.cloudflare.com/) → 左侧菜单 **Storage & Databases** → **KV** → **Create a namespace**（名称可填 `media-archive`）。
2. 进入你的 Pages 项目 → **Settings** → **Functions** → **KV namespace bindings**（或 **Bindings** → **Add** → **KV namespace**）。
3. 为 **Production** 与 **Preview** 环境添加绑定：

| Variable name（变量名） | KV namespace | 说明 |
| :--- | :--- | :--- |
| `MEDIA_KV` | 选择你创建的 `media-archive` | **无需信用卡**，直接存放图片/文件及元数据 |

> 如果以后绑定了信用卡并开通了 R2，只需改为在 **R2 bucket bindings** 中绑定变量名 `MEDIA_BUCKET` 即可，代码会自动优先使用 R2。

---

## 二、Cloudflare Pages 构建设置（GitHub 拉取部署）

| 设置项 | 填写值 | 说明 |
| :--- | :--- | :--- |
| **Framework preset** | `None` | 使用自定义静态导出命令并保留 `/functions` |
| **Build command** | `npm run build:cf` | 导出前端静态文件至 `out/`，并启用 `/functions/api/*` |
| **Build output directory** | `out` | 静态输出目录 |
| **Root directory** | `/`（留空） | 仓库根目录 |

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
- **注意**：调用 Telegram `setWebhook` 时，`secret_token` 参数必须与此值完全一致。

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

部署完成并配置好 `MEDIA_KV`（或 `MEDIA_BUCKET`）与上述环境变量后，在本地终端执行一次以下命令：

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

- **直接发送图片或文件**：自动保存并在网站展示（附言中的 `#分类名称` 会自动识别为分类标签）。
- **`/list`**：查看最近归档的 10 个文件与对应的 `Key`。
- **`/delete <key>`**：永久删除指定文件。
- **`/help`**：查看使用说明。
