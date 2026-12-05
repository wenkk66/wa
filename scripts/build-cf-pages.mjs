import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const appApiDir = path.join(rootDir, 'app', 'api');
const tempApiDir = path.join(rootDir, '.tmp-app-api');
const nextTypesDir = path.join(rootDir, '.next');

function cleanupTempDir() {
  if (fs.existsSync(tempApiDir) && !fs.existsSync(appApiDir)) {
    fs.renameSync(tempApiDir, appApiDir);
  }
}

process.on('SIGINT', () => {
  cleanupTempDir();
  process.exit(1);
});

process.on('SIGTERM', () => {
  cleanupTempDir();
  process.exit(1);
});

let movedApiDir = false;

try {
  // Clean stale .next cache so Next.js typegen does not reference temporarily moved app/api routes
  if (fs.existsSync(nextTypesDir)) {
    fs.rmSync(nextTypesDir, { recursive: true, force: true });
  }

  // Cloudflare Pages serves /functions/api/* instead of Next.js /app/api/*
  if (fs.existsSync(appApiDir)) {
    if (fs.existsSync(tempApiDir)) {
      fs.rmSync(tempApiDir, { recursive: true, force: true });
    }
    fs.renameSync(appApiDir, tempApiDir);
    movedApiDir = true;
  }

  execSync('npx next build', {
    stdio: 'inherit',
    env: {
      ...process.env,
      NODE_ENV: 'production',
      CLOUDFLARE_PAGES: '1',
    },
  });
} finally {
  if (movedApiDir) {
    cleanupTempDir();
  }
}
