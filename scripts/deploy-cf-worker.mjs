import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const RUNTIME_SECRET_KEYS = [
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_WEBHOOK_SECRET',
  'TELEGRAM_ADMIN_IDS',
  'ADMIN_PASSCODE',
];

function parseWorkerName(args) {
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg.startsWith('--name=')) {
      return arg.slice('--name='.length).trim();
    }
    if (arg === '--name' && args[i + 1]) {
      return args[i + 1].trim();
    }
  }
  return (process.env.CF_WORKER_NAME || '').trim();
}

const workerName = parseWorkerName(process.argv.slice(2));
if (!workerName) {
  console.error(
    '缺少 Worker 名称：请在部署命令加上 --name=你的项目名称，或在 Cloudflare 构建变量中设置 CF_WORKER_NAME。'
  );
  process.exit(1);
}

const config = {
  name: workerName,
  main: 'worker.ts',
  compatibility_date: '2025-05-01',
  keep_vars: true,
  assets: {
    directory: './out',
    binding: 'ASSETS',
  },
};

const kvId = (process.env.MEDIA_KV_ID || '').trim();
if (kvId) {
  config.kv_namespaces = [{ binding: 'MEDIA_KV', id: kvId }];
}

const bucketName = (process.env.MEDIA_BUCKET_NAME || '').trim();
if (bucketName) {
  config.r2_buckets = [{ binding: 'MEDIA_BUCKET', bucket_name: bucketName }];
}

const buildProvidedSecrets = {};
for (const key of RUNTIME_SECRET_KEYS) {
  const val = (process.env[key] || '').trim();
  if (val) {
    buildProvidedSecrets[key] = val;
  }
}
const secretKeysToSync = Object.keys(buildProvidedSecrets);

const outDir = path.resolve(process.cwd(), 'out');
const tempConfigPath = path.resolve(process.cwd(), '.wrangler.deploy.json');
const tempSecretsPath = path.resolve(process.cwd(), '.wrangler.secrets.env');

try {
  if (!fs.existsSync(outDir)) {
    console.log('[deploy:cf] 未检测到 out 目录，自动执行 scripts/build-cf-pages.mjs 导出静态资源...');
    execFileSync('node', ['scripts/build-cf-pages.mjs'], {
      stdio: 'inherit',
    });
  }

  fs.writeFileSync(tempConfigPath, JSON.stringify(config, null, 2), 'utf8');

  console.log(`[deploy:cf] 目标 Worker: ${workerName}`);
  console.log(
    `[deploy:cf] 存储绑定: ${
      [kvId ? 'MEDIA_KV' : null, bucketName ? 'MEDIA_BUCKET' : null].filter(Boolean).join(', ') ||
      '未在构建变量中检测到 MEDIA_KV_ID 或 MEDIA_BUCKET_NAME'
    }`
  );
  console.log('[deploy:cf] 已启用 keep_vars=true 与 --keep-vars，保留控制台已有运行时变量');

  execFileSync('npx', ['wrangler', 'deploy', '--config', tempConfigPath, '--keep-vars'], {
    stdio: 'inherit',
  });

  if (secretKeysToSync.length > 0) {
    const dotenvContent = secretKeysToSync
      .map((key) => `${key}=${JSON.stringify(buildProvidedSecrets[key])}`)
      .join('\n');
    fs.writeFileSync(tempSecretsPath, `${dotenvContent}\n`, { encoding: 'utf8', mode: 0o600 });
    console.log(`[deploy:cf] 正在同步构建变量中的运行时机密: ${secretKeysToSync.join(', ')}`);
    execFileSync(
      'npx',
      ['wrangler', 'secret', 'bulk', tempSecretsPath, '--config', tempConfigPath],
      {
        stdio: 'inherit',
      }
    );
  }
} finally {
  if (fs.existsSync(tempConfigPath)) {
    fs.rmSync(tempConfigPath, { force: true });
  }
  if (fs.existsSync(tempSecretsPath)) {
    fs.rmSync(tempSecretsPath, { force: true });
  }
}

