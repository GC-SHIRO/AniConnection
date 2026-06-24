import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';

const port = Number(process.env.PORT || 3140);
const root = resolve('dist');
const dataDir = resolve('data');
const cardsFile = join(dataDir, 'cards.json');
const maxBodyBytes = 3 * 1024 * 1024;
const adminPassword = '131072';
const initialCards = [
  { id: 'seed-detail-1', type: 'detail', status: 'approved', cn: '星野梦', tags: ['绘画', '音游', '动漫', '猫咪'], schoolYear: '24届', currentSchool: '星海高中', region: '深圳', likes: '画水彩、听J-POP、看新番、撸猫', dislikes: '尬聊、已读不回、过度负能量', contact: 'QQ: 2847****', image: true },
  { id: 'seed-detail-2', type: 'detail', status: 'approved', cn: '凛冬将至', tags: ['游戏', '科幻', '咖啡', '摄影'], schoolYear: '23届', currentSchool: '南山高中', region: '深圳', likes: 'FPS游戏、硬科幻小说、手冲咖啡、街拍', dislikes: '剧透、虚假信息、吵闹环境', contact: 'WeChat: winter_**', image: false },
  { id: 'seed-detail-3', type: 'detail', status: 'approved', cn: 'Sakura', tags: ['Cosplay', 'JK制服', '手账', '甜点'], schoolYear: '25届', currentSchool: '实验高中', region: '深圳', likes: '做手账、探店甜品、cos正片、收集贴纸', dislikes: '盗图、催更、伸手党', contact: 'QQ: 3156****', image: true },
  { id: 'seed-detail-4', type: 'detail', status: 'approved', cn: '深海旅人', tags: ['潜水', '旅行', '哲学', '电子乐'], schoolYear: '22届', currentSchool: '外国语高中', region: '深圳', likes: '海岛旅行、ambient音乐、深夜读书', dislikes: '肤浅闲聊、人多拥挤', contact: 'Email: deep***@ocean.me', image: false },
  { id: 'seed-detail-5', type: 'detail', status: 'approved', cn: '薄荷汽水', tags: ['植物', '手作', 'indie音乐', '极简'], schoolYear: '24届', currentSchool: '高级中学', region: '深圳', likes: '养多肉、做手工皂、听独立音乐', dislikes: '塑料浪费、大声公放', contact: 'WeChat: mint_so****', image: true },
  { id: 'seed-detail-6', type: 'detail', status: 'approved', cn: '電脳猫', tags: ['编程', '赛博朋克', '猫咪', '像素画'], schoolYear: '23届', currentSchool: '科技高中', region: '深圳', likes: '写前端、玩2077、画像素、喂流浪猫', dislikes: '996、无意义会议、封闭生态', contact: 'Discord: cybercat#****', image: false },
  { id: 'seed-detail-7', type: 'detail', status: 'approved', cn: '月光流域', tags: ['钢琴', '古典乐', '诗歌', '月亮'], schoolYear: '25届', currentSchool: '艺术高中', region: '深圳', likes: '弹肖邦、写短诗、夜跑、看月亮', dislikes: '嘈杂、不守时、快餐文化', contact: 'QQ: 1793****', image: true },
  { id: 'seed-image-1', type: 'image', status: 'approved', floatTag: '扩列图' },
  { id: 'seed-image-2', type: 'image', status: 'approved', floatTag: '扩列图' },
  { id: 'seed-image-3', type: 'image', status: 'approved', floatTag: '扩列图' },
  { id: 'seed-image-4', type: 'image', status: 'approved', floatTag: '扩列图' },
  { id: 'seed-image-5', type: 'image', status: 'approved', floatTag: '扩列图' }
];
const mimeTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon'
};

function ensureDataFile() {
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
  if (!existsSync(cardsFile)) writeFileSync(cardsFile, `${JSON.stringify(initialCards.map(card => sanitizeCard(card)), null, 2)}\n`);
}

function readCards() {
  ensureDataFile();
  try {
    const cards = JSON.parse(readFileSync(cardsFile, 'utf8'));
    return Array.isArray(cards) ? cards : [];
  } catch {
    return [];
  }
}

function writeCards(cards) {
  ensureDataFile();
  writeFileSync(cardsFile, `${JSON.stringify(cards.slice(0, 100), null, 2)}\n`);
}

function sanitizeText(value, maxLength, fallback = '') {
  return String(value || fallback).trim().slice(0, maxLength);
}

function sanitizeCard(input) {
  const type = input?.type === 'image' ? 'image' : 'detail';
  const status = input?.status === 'approved' ? 'approved' : 'pending';
  const imageUrl = typeof input?.imageUrl === 'string' && input.imageUrl.startsWith('data:image/') ? input.imageUrl : '';
  const base = {
    id: sanitizeText(input?.id, 80, randomUUID()),
    type,
    status,
    floatTag: sanitizeText(input?.floatTag, 20, type === 'image' ? '新扩列图' : ''),
    gradient: sanitizeText(input?.gradient, 500),
    pattern: sanitizeText(input?.pattern, 500),
    imageUrl,
    createdAt: sanitizeText(input?.createdAt, 40, new Date().toISOString())
  };

  if (type === 'image') return base;

  const tags = Array.isArray(input?.tags) ? input.tags : [];
  return {
    ...base,
    cn: sanitizeText(input?.cn, 30, '匿名旅人'),
    tags: tags.map(tag => sanitizeText(tag, 20)).filter(Boolean).slice(0, 5),
    likes: sanitizeText(input?.likes, 200, '热爱生活'),
    dislikes: sanitizeText(input?.dislikes, 200, '暂无'),
    contact: sanitizeText(input?.contact, 60, '暂未填写'),
    schoolYear: sanitizeText(input?.schoolYear, 20),
    currentSchool: sanitizeText(input?.currentSchool, 50),
    region: sanitizeText(input?.region, 50),
    font: sanitizeText(input?.font, 80, 'var(--font-cn)'),
    image: Boolean(input?.image || imageUrl)
  };
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache'
  });
  res.end(JSON.stringify(payload));
}

function readRequestBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let body = '';
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBodyBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      body += chunk;
    });
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

async function handleApi(req, res, pathname) {
  if (!pathname.startsWith('/api/cards')) return false;
  const parts = pathname.split('/').filter(Boolean);
  const cardId = parts[2];

  if (pathname === '/api/cards' && req.method === 'GET') {
    const requestUrl = new URL(req.url || '/', `http://localhost:${port}`);
    const status = requestUrl.searchParams.get('status') || 'approved';
    if (status === 'all' && req.headers['x-admin-password'] !== adminPassword) {
      sendJson(res, 401, { error: 'Unauthorized' });
      return true;
    }
    const cards = readCards();
    sendJson(res, 200, { cards: status === 'all' ? cards : cards.filter(card => card.status === status) });
    return true;
  }

  if (pathname === '/api/cards' && req.method === 'POST') {
    try {
      const body = await readRequestBody(req);
      const card = { ...sanitizeCard(JSON.parse(body || '{}')), status: 'pending', createdAt: new Date().toISOString() };
      const cards = [card, ...readCards().filter(item => item.id !== card.id)].slice(0, 100);
      writeCards(cards);
      sendJson(res, 201, { card, cards });
    } catch (error) {
      sendJson(res, error.message === 'Payload too large' ? 413 : 400, { error: error.message || 'Bad request' });
    }
    return true;
  }

  if (cardId && req.method === 'PATCH') {
    if (req.headers['x-admin-password'] !== adminPassword) {
      sendJson(res, 401, { error: 'Unauthorized' });
      return true;
    }
    try {
      const body = await readRequestBody(req);
      const input = JSON.parse(body || '{}');
      const cards = readCards();
      const card = cards.find(item => item.id === cardId);
      if (!card) {
        sendJson(res, 404, { error: 'Card not found' });
        return true;
      }
      if (input.status !== 'approved' && input.status !== 'pending') {
        sendJson(res, 400, { error: 'Invalid status' });
        return true;
      }
      card.status = input.status;
      card.reviewedAt = new Date().toISOString();
      writeCards(cards);
      sendJson(res, 200, { card, cards });
    } catch (error) {
      sendJson(res, 400, { error: error.message || 'Bad request' });
    }
    return true;
  }

  if (cardId && req.method === 'DELETE') {
    if (req.headers['x-admin-password'] !== adminPassword) {
      sendJson(res, 401, { error: 'Unauthorized' });
      return true;
    }
    const cards = readCards();
    const nextCards = cards.filter(item => item.id !== cardId);
    if (nextCards.length === cards.length) {
      sendJson(res, 404, { error: 'Card not found' });
      return true;
    }
    writeCards(nextCards);
    sendJson(res, 200, { cards: nextCards });
    return true;
  }

  res.writeHead(405, { Allow: 'GET, POST, PATCH, DELETE' });
  res.end();
  return true;
}

function resolveRequestPath(url) {
  const pathname = decodeURIComponent(new URL(url, `http://localhost:${port}`).pathname);
  const requested = normalize(pathname).replace(/^(\.\.[/\\])+/, '');
  let filePath = join(root, requested);

  if (!filePath.startsWith(root)) return null;
  if (existsSync(filePath) && statSync(filePath).isDirectory()) filePath = join(filePath, 'index.html');
  if (!existsSync(filePath)) filePath = join(root, 'index.html');
  return filePath;
}

createServer(async (req, res) => {
  const requestUrl = new URL(req.url || '/', `http://localhost:${port}`);
  if (await handleApi(req, res, requestUrl.pathname)) return;

  const filePath = resolveRequestPath(req.url || '/');
  if (!filePath || !existsSync(filePath)) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

  res.writeHead(200, {
    'Content-Type': mimeTypes[extname(filePath)] || 'application/octet-stream',
    'Cache-Control': filePath.endsWith('index.html') ? 'no-cache' : 'public, max-age=31536000, immutable'
  });
  createReadStream(filePath).pipe(res);
}).listen(port, () => {
  console.log(`AniConnection is running at http://localhost:${port}`);
});
