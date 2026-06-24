import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { createReadStream, existsSync, mkdirSync, readFileSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import Database from 'better-sqlite3';

const port = Number(process.env.PORT || 3140);
const root = resolve('dist');
const dataDir = resolve('data');
const uploadDir = join(dataDir, 'uploads');
const cardsFile = join(dataDir, 'cards.json');
const databaseFile = join(dataDir, 'aniconnection.sqlite');
const maxBodyBytes = 4 * 1024 * 1024;
const maxImageBytes = 2 * 1024 * 1024;
const adminPassword = '131072';
let db;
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
  '.gif': 'image/gif',
  '.ico': 'image/x-icon'
};

function ensureDataFile() {
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
  if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });
  ensureDatabase();
}

function ensureDatabase() {
  if (db) return db;
  if (!existsSync(dataDir)) mkdirSync(dataDir, { recursive: true });
  if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });
  db = new Database(databaseFile);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS cards (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL CHECK (type IN ('detail', 'image')),
      status TEXT NOT NULL CHECK (status IN ('pending', 'approved')),
      float_tag TEXT NOT NULL DEFAULT '',
      gradient TEXT NOT NULL DEFAULT '',
      pattern TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      cn TEXT NOT NULL DEFAULT '',
      tags TEXT NOT NULL DEFAULT '[]',
      likes TEXT NOT NULL DEFAULT '',
      dislikes TEXT NOT NULL DEFAULT '',
      contact TEXT NOT NULL DEFAULT '',
      school_year TEXT NOT NULL DEFAULT '',
      current_school TEXT NOT NULL DEFAULT '',
      region TEXT NOT NULL DEFAULT '',
      font TEXT NOT NULL DEFAULT '',
      image INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      reviewed_at TEXT NOT NULL DEFAULT ''
    );
    CREATE INDEX IF NOT EXISTS idx_cards_status_created_at ON cards(status, created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_cards_created_at ON cards(created_at DESC);
  `);
  migrateCardsIntoDatabase();
  return db;
}

function migrateCardsIntoDatabase() {
  const database = db;
  const count = database.prepare('SELECT COUNT(*) AS count FROM cards').get().count;
  if (count > 0) return;

  const sourceCards = readCardsFromJson();
  const cards = sourceCards.length ? sourceCards : initialCards;
  const insertMany = database.transaction(items => {
    for (const card of items) upsertCard(sanitizeCard(card), false);
    trimCards();
  });
  insertMany(cards);
}

function readCardsFromJson() {
  if (!existsSync(cardsFile)) return [];
  try {
    const cards = JSON.parse(readFileSync(cardsFile, 'utf8'));
    return Array.isArray(cards) ? cards : [];
  } catch {
    return [];
  }
}

function readCards(status = 'approved') {
  const database = ensureDatabase();
  const rows = status === 'all'
    ? database.prepare('SELECT * FROM cards ORDER BY datetime(created_at) DESC LIMIT 100').all()
    : database.prepare('SELECT * FROM cards WHERE status = ? ORDER BY datetime(created_at) DESC LIMIT 100').all(status);
  return rows.map(rowToCard);
}

function findCard(id) {
  const row = ensureDatabase().prepare('SELECT * FROM cards WHERE id = ?').get(id);
  return row ? rowToCard(row) : null;
}

function upsertCard(card, shouldTrim = true) {
  ensureDatabase().prepare(`
    INSERT INTO cards (
      id, type, status, float_tag, gradient, pattern, image_url, cn, tags, likes,
      dislikes, contact, school_year, current_school, region, font, image, created_at, reviewed_at
    ) VALUES (
      @id, @type, @status, @floatTag, @gradient, @pattern, @imageUrl, @cn, @tagsJson, @likes,
      @dislikes, @contact, @schoolYear, @currentSchool, @region, @font, @imageValue, @createdAt, @reviewedAt
    )
    ON CONFLICT(id) DO UPDATE SET
      type = excluded.type,
      status = excluded.status,
      float_tag = excluded.float_tag,
      gradient = excluded.gradient,
      pattern = excluded.pattern,
      image_url = excluded.image_url,
      cn = excluded.cn,
      tags = excluded.tags,
      likes = excluded.likes,
      dislikes = excluded.dislikes,
      contact = excluded.contact,
      school_year = excluded.school_year,
      current_school = excluded.current_school,
      region = excluded.region,
      font = excluded.font,
      image = excluded.image,
      created_at = excluded.created_at,
      reviewed_at = excluded.reviewed_at
  `).run(cardToRow(card));
  if (shouldTrim) trimCards();
}

function updateCardStatus(id, status) {
  const reviewedAt = new Date().toISOString();
  const result = ensureDatabase()
    .prepare('UPDATE cards SET status = ?, reviewed_at = ? WHERE id = ?')
    .run(status, reviewedAt, id);
  return result.changes ? findCard(id) : null;
}

function deleteCardById(id) {
  const card = findCard(id);
  if (!card) return null;
  ensureDatabase().prepare('DELETE FROM cards WHERE id = ?').run(id);
  deleteStoredImage(card.imageUrl);
  return card;
}

function trimCards() {
  const staleCards = ensureDatabase()
    .prepare('SELECT * FROM cards ORDER BY datetime(created_at) DESC LIMIT -1 OFFSET 100')
    .all()
    .map(rowToCard);
  if (!staleCards.length) return;
  const remove = ensureDatabase().transaction(cards => {
    for (const card of cards) {
      ensureDatabase().prepare('DELETE FROM cards WHERE id = ?').run(card.id);
      deleteStoredImage(card.imageUrl);
    }
  });
  remove(staleCards);
}

function cardToRow(card) {
  return {
    id: card.id,
    type: card.type,
    status: card.status,
    floatTag: card.floatTag || '',
    gradient: card.gradient || '',
    pattern: card.pattern || '',
    imageUrl: card.imageUrl || '',
    cn: card.cn || '',
    tagsJson: JSON.stringify(Array.isArray(card.tags) ? card.tags : []),
    likes: card.likes || '',
    dislikes: card.dislikes || '',
    contact: card.contact || '',
    schoolYear: card.schoolYear || '',
    currentSchool: card.currentSchool || '',
    region: card.region || '',
    font: card.font || '',
    imageValue: card.image ? 1 : 0,
    createdAt: card.createdAt || new Date().toISOString(),
    reviewedAt: card.reviewedAt || ''
  };
}

function rowToCard(row) {
  const base = {
    id: row.id,
    type: row.type,
    status: row.status,
    floatTag: row.float_tag,
    gradient: row.gradient,
    pattern: row.pattern,
    imageUrl: row.image_url,
    createdAt: row.created_at
  };

  if (row.reviewed_at) base.reviewedAt = row.reviewed_at;
  if (row.type === 'image') return base;

  let tags = [];
  try {
    const parsed = JSON.parse(row.tags || '[]');
    tags = Array.isArray(parsed) ? parsed : [];
  } catch {
    tags = [];
  }

  return {
    ...base,
    cn: row.cn,
    tags,
    likes: row.likes,
    dislikes: row.dislikes,
    contact: row.contact,
    schoolYear: row.school_year,
    currentSchool: row.current_school,
    region: row.region,
    font: row.font || 'var(--font-cn)',
    image: Boolean(row.image || row.image_url)
  };
}

function sanitizeText(value, maxLength, fallback = '') {
  return String(value || fallback).trim().slice(0, maxLength);
}

function storeDataImage(dataUrl) {
  const match = /^data:image\/(png|jpe?g|webp|gif);base64,([a-z0-9+/=\s]+)$/i.exec(dataUrl);
  if (!match) return '';

  const extension = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2].replace(/\s/g, ''), 'base64');
  if (!buffer.length || buffer.length > maxImageBytes) return '';

  if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  writeFileSync(join(uploadDir, filename), buffer);
  return `/uploads/${filename}`;
}

function storeUploadedImage(file) {
  if (!file?.content?.length) return '';
  const mimeType = String(file.contentType || '').toLowerCase();
  const allowedTypes = new Map([
    ['image/png', 'png'],
    ['image/jpeg', 'jpg'],
    ['image/webp', 'webp'],
    ['image/gif', 'gif']
  ]);
  const extension = allowedTypes.get(mimeType);
  if (!extension) throw new Error('Invalid image type');
  if (file.content.length > maxImageBytes) throw new Error('Image too large');

  if (!existsSync(uploadDir)) mkdirSync(uploadDir, { recursive: true });
  const filename = `${randomUUID()}.${extension}`;
  writeFileSync(join(uploadDir, filename), file.content);
  return `/uploads/${filename}`;
}

function sanitizeImageUrl(value) {
  if (typeof value !== 'string') return '';
  if (value.startsWith('/uploads/')) return sanitizeText(value, 180);
  if (value.startsWith('data:image/')) return storeDataImage(value);
  return '';
}

function deleteStoredImage(imageUrl) {
  if (typeof imageUrl !== 'string' || !imageUrl.startsWith('/uploads/')) return;
  const filename = normalize(imageUrl.replace(/^\/uploads\//, ''));
  if (filename.startsWith('..') || filename.includes('..\\') || filename.includes('../')) return;
  const filePath = resolve(uploadDir, filename);
  if (!isInsideDirectory(filePath, uploadDir)) return;
  try {
    if (existsSync(filePath)) unlinkSync(filePath);
  } catch {
    // The card can still be deleted if image cleanup fails.
  }
}

function sanitizeCard(input) {
  const type = input?.type === 'image' ? 'image' : 'detail';
  const status = input?.status === 'approved' ? 'approved' : 'pending';
  const imageUrl = sanitizeImageUrl(input?.imageUrl);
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

function readRequestBodyBuffer(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBodyBytes) {
        reject(new Error('Payload too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function readRequestBody(req) {
  const body = await readRequestBodyBuffer(req);
  return body.toString('utf8');
}

function parseMultipartForm(req, body) {
  const contentType = req.headers['content-type'] || '';
  const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
  const boundary = boundaryMatch?.[1] || boundaryMatch?.[2];
  if (!boundary) throw new Error('Missing multipart boundary');

  const delimiter = Buffer.from(`--${boundary}`);
  const fields = {};
  const files = {};
  let cursor = body.indexOf(delimiter);
  if (cursor === -1) throw new Error('Invalid multipart body');
  cursor += delimiter.length;

  while (cursor < body.length) {
    if (body.slice(cursor, cursor + 2).toString() === '--') break;
    if (body.slice(cursor, cursor + 2).toString() === '\r\n') cursor += 2;

    const next = body.indexOf(delimiter, cursor);
    if (next === -1) break;
    let part = body.slice(cursor, next);
    if (part.slice(-2).toString() === '\r\n') part = part.slice(0, -2);

    const headerEnd = part.indexOf(Buffer.from('\r\n\r\n'));
    if (headerEnd !== -1) {
      const headerText = part.slice(0, headerEnd).toString('utf8');
      const content = part.slice(headerEnd + 4);
      const disposition = /content-disposition:\s*form-data;([^\r\n]+)/i.exec(headerText)?.[1] || '';
      const name = /name="([^"]+)"/i.exec(disposition)?.[1];
      const filename = /filename="([^"]*)"/i.exec(disposition)?.[1];
      const contentTypeHeader = /content-type:\s*([^\r\n]+)/i.exec(headerText)?.[1]?.trim() || '';

      if (name && filename !== undefined) {
        files[name] = { filename, contentType: contentTypeHeader, content };
      } else if (name) {
        fields[name] = content.toString('utf8');
      }
    }

    cursor = next + delimiter.length;
  }

  return { fields, files };
}

async function readCardPostInput(req) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    return JSON.parse((await readRequestBody(req)) || '{}');
  }

  const body = await readRequestBodyBuffer(req);
  const { fields, files } = parseMultipartForm(req, body);
  const input = JSON.parse(fields.card || '{}');
  const uploadedImageUrl = files.image ? storeUploadedImage(files.image) : '';
  return uploadedImageUrl ? { ...input, imageUrl: uploadedImageUrl, image: true } : input;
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
    sendJson(res, 200, { cards: readCards(status) });
    return true;
  }

  if (pathname === '/api/cards' && req.method === 'POST') {
    try {
      const input = await readCardPostInput(req);
      const card = { ...sanitizeCard(input), status: 'pending', createdAt: new Date().toISOString() };
      const existing = findCard(card.id);
      if (existing && existing.imageUrl !== card.imageUrl) deleteStoredImage(existing.imageUrl);
      upsertCard(card);
      const cards = readCards('all');
      sendJson(res, 201, { card, cards });
    } catch (error) {
      const statusCode = error.message === 'Payload too large' || error.message === 'Image too large' ? 413 : 400;
      sendJson(res, statusCode, { error: error.message || 'Bad request' });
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
      const card = findCard(cardId);
      if (!card) {
        sendJson(res, 404, { error: 'Card not found' });
        return true;
      }
      if (input.status !== 'approved' && input.status !== 'pending') {
        sendJson(res, 400, { error: 'Invalid status' });
        return true;
      }
      const updatedCard = updateCardStatus(cardId, input.status);
      sendJson(res, 200, { card: updatedCard, cards: readCards('all') });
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
    const deletedCard = deleteCardById(cardId);
    if (!deletedCard) {
      sendJson(res, 404, { error: 'Card not found' });
      return true;
    }
    sendJson(res, 200, { cards: readCards('all') });
    return true;
  }

  res.writeHead(405, { Allow: 'GET, POST, PATCH, DELETE' });
  res.end();
  return true;
}

function isInsideDirectory(filePath, directory) {
  const target = resolve(filePath);
  const parent = resolve(directory);
  return target === parent || target.startsWith(`${parent}\\`) || target.startsWith(`${parent}/`);
}

function resolveUploadPath(url) {
  const pathname = decodeURIComponent(new URL(url, `http://localhost:${port}`).pathname);
  if (!pathname.startsWith('/uploads/')) return null;
  const requested = normalize(pathname.replace(/^\/uploads\//, ''));
  if (requested.startsWith('..') || requested.includes('..\\') || requested.includes('../')) return null;
  const filePath = resolve(uploadDir, requested);
  if (!isInsideDirectory(filePath, uploadDir) || !existsSync(filePath) || statSync(filePath).isDirectory()) return null;
  return filePath;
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

  const uploadPath = resolveUploadPath(req.url || '/');
  if (uploadPath) {
    res.writeHead(200, {
      'Content-Type': mimeTypes[extname(uploadPath)] || 'application/octet-stream',
      'Cache-Control': 'public, max-age=31536000, immutable'
    });
    createReadStream(uploadPath).pipe(res);
    return;
  }
  if (requestUrl.pathname.startsWith('/uploads/')) {
    res.writeHead(404);
    res.end('Not found');
    return;
  }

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
