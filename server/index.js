import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { initDb, getDbMode } from './db.js';
import { seedInitialData } from './seed.js';
import publicRoutes from './routes/public.js';
import adminRoutes from './routes/admin.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';

app.use(express.json({ limit: '25mb' }));
app.use(express.urlencoded({ extended: true, limit: '25mb' }));

// Health check for cloud deployments (Render / Zeabur / Railway / Docker)
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', dbMode: getDbMode(), timestamp: new Date().toISOString() });
});

app.use('/api/public', publicRoutes);
app.use('/api/admin', adminRoutes);

// Serve built frontend static assets
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

function getLanIps() {
  const ips = [];
  const nets = os.networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      if (net.family === 'IPv4' && !net.internal) {
        ips.push(net.address);
      }
    }
  }
  return ips;
}

async function start() {
  await initDb();
  await seedInitialData();

  app.listen(PORT, HOST, () => {
    const adminPath = String(process.env.ADMIN_PATH || '/twcaa-admin').trim();
    const cleanAdminPath = adminPath.startsWith('/') ? adminPath : `/${adminPath}`;
    console.log('');
    console.log('==============================================================');
    console.log('  遙控無人機操作證學科測驗平台 已啟動！');
    console.log(`  資料庫模式：${getDbMode().toUpperCase()}`);
    console.log(`  本機網址：  http://localhost:${PORT}`);
    const lanIps = getLanIps();
    if (lanIps.length > 0) {
      console.log(`  區網網址：  http://${lanIps[0]}:${PORT}`);
    }
    console.log(`  管理員專屬隱藏路徑：http://localhost:${PORT}${cleanAdminPath}`);
    console.log('==============================================================');
    console.log('');
  });
}

start().catch((err) => {
  console.error('[Server Fatal Error]', err);
  process.exit(1);
});
