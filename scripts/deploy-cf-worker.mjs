import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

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

const tempConfigPath = path.resolve(process.cwd(), '.wrangler.deploy.json');

try {
  fs.writeFileSync(tempConfigPath, JSON.stringify(config, null, 2), 'utf8');
  execFileSync('npx', ['wrangler', 'deploy', '--config', tempConfigPath, '--keep-vars'], {
    stdio: 'inherit',
  });
} finally {
  if (fs.existsSync(tempConfigPath)) {
    fs.rmSync(tempConfigPath, { force: true });
  }
}
