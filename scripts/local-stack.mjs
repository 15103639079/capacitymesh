#!/usr/bin/env node
// 本地专用：独立数据、仅回环监听，统一管理三个服务。
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const data = path.join(root, '.local');
const game = process.env.GAME_WEB || path.join(os.homedir(), 'Desktop/game-lounge/mahjong/web');
await mkdir(data, { recursive: true, mode: 0o700 });
const key = path.join(data, 'master.key');
try { await writeFile(key, randomBytes(32).toString('base64url'), { flag: 'wx', mode: 0o600 }); } catch (error) { if (error.code !== 'EEXIST') throw error; }
await access(path.join(game, 'dist/index.html'));
const children = [];
let stopping = false;
function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill('SIGTERM');
  process.exitCode = code;
}
function start(command, args, cwd, env = {}) {
  const child = spawn(command, args, { cwd, stdio: 'inherit', env: { ...process.env, ...env } });
  children.push(child);
  child.on('error', error => { console.error('本地服务启动失败：', error.message); stop(1); });
  child.on('exit', code => { if (!stopping) { console.error('本地服务已退出，请检查端口和依赖。'); stop(code || 1); } });
}
process.on('SIGINT', () => stop());
process.on('SIGTERM', () => stop());
start(process.env.PYTHON_BIN || path.join(data, 'venv/bin/python'), ['server/app.py'], root, {
  CAPACITYMESH_DB: path.join(data, 'preview.db'), CAPACITYMESH_MASTER_KEY_FILE: key,
  CAPACITYMESH_HOST: '127.0.0.1', CAPACITYMESH_PORT: '8787',
  CAPACITYMESH_SIGNUP_GRANT_CREDITS: '0', CAPACITYMESH_PUBLIC_URL: '',
  CAPACITYMESH_STRIPE_SECRET_KEY: '', CAPACITYMESH_STRIPE_WEBHOOK_SECRET: '', CAPACITYMESH_STRIPE_PRO_PRICE_ID: '', PYTHONUNBUFFERED: '1',
});
start(process.execPath, ['server/rooms.mjs'], game, { HOST: '127.0.0.1', PORT: '8790', CAPACITYMESH_PORT: '8787' });
start(process.execPath, ['scripts/local-preview.mjs'], root, { PREVIEW_HOST: '127.0.0.1', PREVIEW_PORT: '4173' });
console.log('本地版本：http://localhost:4173/ （Ctrl+C 停止全部服务）');
