<template>
  <main :class="['app-shell', { 'light-mode': isLightMode }]">
    <div class="bg-aurora aurora-1"></div>
    <div class="bg-aurora aurora-2"></div>
    <div class="bg-aurora aurora-3"></div>
    <canvas ref="canvasRef" id="particle-canvas"></canvas>

    <div class="toast" :class="{ show: toast.visible }">{{ toast.message }}</div>

    <div class="main-container">
      <div class="top-bar">
        <div class="brand">
          <img class="brand-logo" :src="logoLink" alt="AniConnection link logo" />
          <div class="brand-copy">
            <div class="brand-en">AniConnection</div>
            <div class="brand-cn">数字扩列墙</div>
            <div class="brand-tagline">随机相遇 · 同频连接</div>
          </div>
        </div>
        <div class="top-actions">
          <button v-if="!isAdminView" class="refresh-hint" type="button" title="重新随机排列卡片" @click="reshuffle">
            <span class="dot-pulse"></span> 随机刷新
          </button>
          <button v-if="isAdminView" class="refresh-hint" type="button" title="返回扩列墙" @click="leaveAdminView">返回前台</button>
          <button class="theme-toggle-btn" type="button" :title="isLightMode ? '切换深色模式' : '切换浅色模式'" @click="toggleTheme">
            <svg v-show="!isLightMode" viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" /></svg>
            <svg v-show="isLightMode" viewBox="0 0 24 24"><circle cx="12" cy="12" r="5" /><path d="M12 1v2m0 18v2M4.22 4.22l1.42 1.42m12.72 12.72 1.42 1.42M1 12h2m18 0h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42" /></svg>
          </button>
        </div>
      </div>

      <section v-if="isAdminView" class="admin-panel">
        <form v-if="!isAdminAuthed" class="admin-login" @submit.prevent="submitAdminPassword">
          <div class="admin-title">后台验证</div>
          <div class="admin-subtitle">请输入后台密码后继续</div>
          <input v-model.trim="adminPasswordInput" class="admin-password-input" type="password" placeholder="后台密码" autofocus />
          <button class="admin-refresh" type="submit">进入后台</button>
        </form>

        <div v-else class="admin-head">
          <div>
            <div class="admin-title">审核后台</div>
            <div class="admin-subtitle">待审核 {{ pendingCount }} 张 · 已通过 {{ approvedCount }} 张</div>
          </div>
          <button class="admin-refresh" type="button" @click="loadAdminCards">刷新</button>
        </div>

        <div v-if="isAdminAuthed && adminLoading" class="admin-empty">正在读取后台数据...</div>
        <div v-else-if="isAdminAuthed && adminCards.length === 0" class="admin-empty">暂无待审核或已发布卡片</div>
        <div v-else-if="isAdminAuthed" class="admin-list">
          <article v-for="card in adminCards" :key="card.id" class="admin-card">
            <div class="admin-card-main">
              <div class="admin-status" :class="card.status">{{ card.status === 'approved' ? '已通过' : '待审核' }}</div>
              <div class="admin-name">{{ card.type === 'detail' ? card.cn : (card.floatTag || '纯图扩列') }}</div>
              <div v-if="card.type === 'detail'" class="admin-tags">
                <span v-for="tag in card.tags" :key="tag">{{ tag }}</span>
              </div>
              <div v-if="card.type === 'detail'" class="admin-meta-line">
                <span v-if="card.schoolYear">学届：{{ card.schoolYear }}</span>
                <span v-if="card.currentSchool">高中：{{ card.currentSchool }}</span>
                <span v-if="card.region">常驻：{{ card.region }}</span>
              </div>
              <p v-if="card.type === 'detail'" class="admin-copy">{{ card.likes }}</p>
              <p v-if="card.type === 'detail'" class="admin-copy muted">拒：{{ card.dislikes }}</p>
              <p v-if="card.type === 'detail'" class="admin-copy muted">联系方式：{{ card.contact }}</p>
              <div v-if="card.imageUrl" class="admin-thumb" :style="{ backgroundImage: `url(${card.imageUrl})` }"></div>
            </div>
            <div class="admin-actions">
              <button v-if="card.status !== 'approved'" class="admin-action approve" type="button" @click="reviewCard(card.id, 'approved')">通过</button>
              <button class="admin-action delete" type="button" @click="deleteCard(card.id)">删除</button>
            </div>
          </article>
        </div>
      </section>

      <div v-else class="card-wall" :class="{ shuffling: isShuffling }">
        <div v-for="(card, index) in visibleCards" :key="card.id" class="card-wrapper" :style="{ animationDelay: `${index * 0.06}s` }" @click="openCardPreview(card)">
          <article v-if="card.type === 'detail'" class="card card-detail" :style="{ fontFamily: card.font || 'var(--font-cn)' }">
            <div class="glint glint-1"></div>
            <div class="glint glint-2"></div>
            <div v-if="card.image || card.imageUrl" class="card-image-area">
              <div class="image-layer" :style="imageLayerStyle(card)"></div>
              <div class="frost-overlay"></div>
            </div>
            <div class="card-header">
              <div class="cn-name">{{ card.cn }}</div>
              <div class="cn-id">#{{ String(index + 1).padStart(3, '0') }}</div>
            </div>
            <div class="tags-row">
              <span v-for="tag in card.tags" :key="tag" class="tag">{{ tag }}</span>
            </div>
            <div v-if="card.schoolYear || card.currentSchool || card.region" class="meta-row">
              <span v-if="card.schoolYear">学届 {{ card.schoolYear }}</span>
              <span v-if="card.currentSchool">{{ card.currentSchool }}</span>
              <span v-if="card.region">常驻 {{ card.region }}</span>
            </div>
            <div class="info-section likes">
              <div class="info-label likes"><span class="dot"></span>喜好</div>
              <div class="info-content">{{ card.likes }}</div>
            </div>
            <div class="info-section dislikes">
              <div class="info-label dislikes"><span class="dot"></span>拒</div>
              <div class="info-content">{{ card.dislikes }}</div>
            </div>
            <button class="contact-hidden" type="button" title="点击显示/复制联系方式" @click.stop="revealContact(card)">
              <div class="contact-label"><EyeIcon />联系方式</div>
              <span class="contact-blurred" :class="{ revealed: revealedContacts.has(card.id) }">{{ card.contact }}</span>
            </button>
          </article>

          <article v-else class="card card-image" :style="imageCardStyle(card)">
            <div class="glint glint-1"></div>
            <div class="glint glint-2"></div>
            <div class="image-layer" :style="imageLayerStyle(card)"></div>
          </article>
        </div>
      </div>

      <footer class="site-credit">
        由<a href="http://106.53.213.90:8080/" target="_blank" rel="noopener noreferrer">省实深圳秋山漫社</a>提供
      </footer>
    </div>

    <div class="preview-overlay" :class="{ active: Boolean(selectedCard) }" :inert="!selectedCard" :aria-hidden="String(!selectedCard)" @click.self="closeCardPreview">
      <div v-if="selectedCard" class="preview-panel" :class="{ 'image-preview-panel': selectedCard.type === 'image' && selectedCard.imageUrl }">
        <button class="modal-close preview-close" type="button" @click="closeCardPreview">&#10005;</button>

        <article v-if="selectedCard.type === 'detail'" class="card card-detail preview-card" :style="{ fontFamily: selectedCard.font || 'var(--font-cn)' }">
          <div class="glint glint-1"></div>
          <div class="glint glint-2"></div>
          <div v-if="selectedCard.image || selectedCard.imageUrl" class="card-image-area">
            <div class="image-layer" :style="imageLayerStyle(selectedCard)"></div>
            <div class="frost-overlay"></div>
          </div>
          <div class="card-header">
            <div class="cn-name">{{ selectedCard.cn }}</div>
            <div class="cn-id">PREVIEW</div>
          </div>
          <div class="tags-row">
            <span v-for="tag in selectedCard.tags" :key="tag" class="tag">{{ tag }}</span>
          </div>
          <div v-if="selectedCard.schoolYear || selectedCard.currentSchool || selectedCard.region" class="meta-row">
            <span v-if="selectedCard.schoolYear">学届 {{ selectedCard.schoolYear }}</span>
            <span v-if="selectedCard.currentSchool">{{ selectedCard.currentSchool }}</span>
            <span v-if="selectedCard.region">常驻 {{ selectedCard.region }}</span>
          </div>
          <div class="info-section likes">
            <div class="info-label likes"><span class="dot"></span>喜好</div>
            <div class="info-content">{{ selectedCard.likes }}</div>
          </div>
          <div class="info-section dislikes">
            <div class="info-label dislikes"><span class="dot"></span>拒</div>
            <div class="info-content">{{ selectedCard.dislikes }}</div>
          </div>
          <button class="contact-hidden" type="button" title="点击显示/复制联系方式" @click.stop="revealContact(selectedCard)">
            <div class="contact-label"><EyeIcon />联系方式</div>
            <span class="contact-blurred" :class="{ revealed: revealedContacts.has(selectedCard.id) }">{{ selectedCard.contact }}</span>
          </button>
        </article>

        <div v-else-if="selectedCard.imageUrl" class="preview-image-scroll">
          <img class="preview-raw-image" :src="selectedCard.imageUrl" :alt="selectedCard.floatTag || '扩列图片预览'" draggable="true" />
        </div>

        <article v-else class="card card-image preview-card preview-image-card" :style="imageCardStyle(selectedCard)">
          <div class="glint glint-1"></div>
          <div class="glint glint-2"></div>
          <div class="image-layer" :style="imageLayerStyle(selectedCard)"></div>
        </article>
      </div>
    </div>

    <div v-if="!isAdminView" class="fab-container">
      <button class="fab" type="button" aria-label="发布扩列卡片" @click="openModal">
        <span>+</span><span class="fab-ring"></span>
      </button>
      <span class="fab-label">发布扩列</span>
    </div>

    <div class="modal-overlay" :class="{ active: isModalOpen }" :inert="!isModalOpen" :aria-hidden="String(!isModalOpen)" @click.self="closeModal">
      <div class="modal-panel">
        <button class="modal-close" type="button" @click="closeModal">&#10005;</button>
        <div class="modal-title">发布扩列卡片</div>
        <div class="toggle-row">
          <span class="toggle-label-text" :class="{ 'active-mode': !isImageMode }">详细模式</span>
          <label class="toggle-switch">
            <input v-model="isImageMode" type="checkbox" />
            <span class="toggle-slider"></span>
          </label>
          <span class="toggle-label-text" :class="{ 'active-mode': isImageMode }">纯图模式</span>
        </div>

        <form @submit.prevent="submitCard">
          <div v-show="!isImageMode">
            <div class="form-group"><label>CN / 网名</label><input v-model.trim="form.cn" type="text" placeholder="例如：星野梦" maxlength="30" /></div>
            <div class="form-group"><label>标签（逗号分隔）</label><input v-model.trim="form.tags" type="text" placeholder="例如：绘画, 音游, 动漫" maxlength="100" /></div>
            <div class="form-grid">
              <div class="form-group"><label>学届</label><input v-model.trim="form.schoolYear" type="text" placeholder="例如：24届" maxlength="20" /></div>
              <div class="form-group"><label>所在高中</label><input v-model.trim="form.currentSchool" type="text" placeholder="例如：某某高中" maxlength="50" /></div>
              <div class="form-group"><label>常驻地区</label><input v-model.trim="form.region" type="text" placeholder="例如：深圳" maxlength="50" /></div>
            </div>
            <div class="form-group">
              <label>扩列图（可选）</label>
              <UploadZone :state="detailUploadState" :preview-url="detailImageUrl" @select="selectDetailFile" @drop-file="readDetailFile" />
              <input ref="detailFileInput" class="file-input" type="file" accept="image/*" @change="readDetailFile($event.target.files?.[0])" />
            </div>
            <div class="form-group"><label class="likes-label">喜好</label><textarea v-model.trim="form.likes" placeholder="喜欢的事物..." maxlength="200"></textarea></div>
            <div class="form-group"><label class="dislikes-label">拒</label><textarea v-model.trim="form.dislikes" placeholder="不太接受的..." maxlength="200"></textarea></div>
            <div class="form-group"><label>联系方式（隐蔽展示）</label><input v-model.trim="form.contact" type="text" placeholder="QQ / 微信 / 其他" maxlength="60" /></div>
            <div class="form-group">
              <label>卡片字体</label>
              <select v-model="form.font">
                <option value="var(--font-cn)">系统默认</option>
                <option value="var(--font-serif)">思源宋体</option>
                <option value="var(--font-rounded)">圆润体</option>
                <option value="var(--font-cursive)">手写体</option>
                <option value="var(--font-mono)">等宽体</option>
              </select>
            </div>
          </div>

          <div v-show="isImageMode">
            <div class="form-group">
              <label>扩列图片</label>
              <UploadZone :state="imageUploadState" :preview-url="imageOnlyUrl" @select="selectImageFile" @drop-file="readImageFile" />
              <input ref="imageFileInput" class="file-input" type="file" accept="image/*" @change="readImageFile($event.target.files?.[0])" />
            </div>
          </div>

          <button type="submit" class="submit-btn"><span class="btn-shimmer"></span>发布扩列</button>
        </form>
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed, defineComponent, h, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import logoLink from './assets/logo-link.svg';

const STORAGE_KEY = 'aniconnection:user-cards:v1';
const THEME_KEY = 'aniconnection:theme:v1';
const API_URL = '/api/cards';
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const ADMIN_PASSWORD = '131072';
const ADMIN_AUTH_KEY = 'aniconnection:admin-auth:v1';

const defaultGradients = [
  'linear-gradient(135deg, #1a1030 0%, #2d1a50 30%, #1e3050 60%, #0d1a2d 100%)',
  'linear-gradient(135deg, #0d1a20 0%, #1a3040 30%, #2a1a30 60%, #0f0d1a 100%)',
  'linear-gradient(135deg, #1a0d20 0%, #2d1540 30%, #1d2840 60%, #0d1218 100%)',
  'linear-gradient(135deg, #151020 0%, #201835 30%, #182535 60%, #0a0f18 100%)',
  'linear-gradient(135deg, #0f1520 0%, #1a2535 30%, #201a30 60%, #0d1018 100%)'
];

const defaultPatterns = [
  'radial-gradient(circle at 30% 40%, rgba(200,160,255,0.5) 0%, transparent 40%), radial-gradient(circle at 70% 60%, rgba(100,200,220,0.4) 0%, transparent 35%)',
  'radial-gradient(circle at 25% 50%, rgba(120,200,240,0.45) 0%, transparent 35%), radial-gradient(circle at 65% 30%, rgba(200,140,240,0.4) 0%, transparent 40%)',
  'radial-gradient(circle at 60% 35%, rgba(180,220,140,0.4) 0%, transparent 38%), radial-gradient(circle at 30% 55%, rgba(220,150,200,0.45) 0%, transparent 35%)',
  'radial-gradient(circle at 40% 30%, rgba(255,180,140,0.4) 0%, transparent 32%), radial-gradient(circle at 55% 55%, rgba(140,200,220,0.5) 0%, transparent 40%)',
  'radial-gradient(circle at 50% 40%, rgba(160,200,255,0.5) 0%, transparent 38%), radial-gradient(circle at 28% 60%, rgba(240,180,200,0.4) 0%, transparent 33%)'
];

const seedCards = [
  { type: 'detail', cn: '星野梦', tags: ['绘画', '音游', '动漫', '猫咪'], likes: '画水彩、听J-POP、看新番、撸猫', dislikes: '尬聊、已读不回、过度负能量', contact: 'QQ: 2847****', image: true },
  { type: 'detail', cn: '凛冬将至', tags: ['游戏', '科幻', '咖啡', '摄影'], likes: 'FPS游戏、硬科幻小说、手冲咖啡、街拍', dislikes: '剧透、虚假信息、吵闹环境', contact: 'WeChat: winter_**', image: false },
  { type: 'detail', cn: 'Sakura', tags: ['Cosplay', 'JK制服', '手账', '甜点'], likes: '做手账、探店甜品、cos正片、收集贴纸', dislikes: '盗图、催更、伸手党', contact: 'QQ: 3156****', image: true },
  { type: 'detail', cn: '深海旅人', tags: ['潜水', '旅行', '哲学', '电子乐'], likes: '海岛旅行、ambient音乐、深夜读书', dislikes: '肤浅闲聊、人多拥挤', contact: 'Email: deep***@ocean.me', image: false },
  { type: 'detail', cn: '薄荷汽水', tags: ['植物', '手作', 'indie音乐', '极简'], likes: '养多肉、做手工皂、听独立音乐', dislikes: '塑料浪费、大声公放', contact: 'WeChat: mint_so****', image: true },
  { type: 'detail', cn: '電脳猫', tags: ['编程', '赛博朋克', '猫咪', '像素画'], likes: '写前端、玩2077、画像素、喂流浪猫', dislikes: '996、无意义会议、封闭生态', contact: 'Discord: cybercat#****', image: false },
  { type: 'detail', cn: '月光流域', tags: ['钢琴', '古典乐', '诗歌', '月亮'], likes: '弹肖邦、写短诗、夜跑、看月亮', dislikes: '嘈杂、不守时、快餐文化', contact: 'QQ: 1793****', image: true },
  { type: 'image', floatTag: '扩列图' },
  { type: 'image', floatTag: '扩列图' },
  { type: 'image', floatTag: '扩列图' },
  { type: 'image', floatTag: '扩列图' },
  { type: 'image', floatTag: '扩列图' }
].map((card, index) => decorateCard(card, `seed-${index}`));

const canvasRef = ref(null);
const detailFileInput = ref(null);
const imageFileInput = ref(null);
const userCards = ref(loadUserCards());
const adminCards = ref([]);
const visibleCards = ref([]);
const isLightMode = ref(localStorage.getItem(THEME_KEY) !== 'dark');
const isImageMode = ref(false);
const isModalOpen = ref(false);
const isShuffling = ref(false);
const isAdminView = ref(window.location.hash === '#admin');
const adminLoading = ref(false);
const isAdminAuthed = ref(sessionStorage.getItem(ADMIN_AUTH_KEY) === 'true');
const adminPasswordInput = ref('');
const hasLoadedServer = ref(false);
const selectedCard = ref(null);
const revealedContacts = ref(new Set());
const detailImageUrl = ref('');
const imageOnlyUrl = ref('');
const detailImageFile = ref(null);
const imageOnlyFile = ref(null);
const toast = reactive({ visible: false, message: '扩列卡片已发布' });
const form = reactive(defaultForm());
let toastTimer = 0;
let cleanupCanvas = () => {};

const allCards = computed(() => hasLoadedServer.value ? userCards.value : [...userCards.value, ...seedCards]);
const pendingCount = computed(() => adminCards.value.filter(card => card.status !== 'approved').length);
const approvedCount = computed(() => adminCards.value.filter(card => card.status === 'approved').length);
const detailUploadState = computed(() => detailImageUrl.value ? { title: '图片预览', subtitle: '点击可重新选择氛围图' } : { title: '点击或拖拽上传氛围图', subtitle: '不填则使用默认流光背景' });
const imageUploadState = computed(() => imageOnlyUrl.value ? { title: '图片预览', subtitle: '点击可重新选择扩列图' } : { title: '点击或拖拽上传扩列图', subtitle: '不填则使用随机流光图' });

watch(isLightMode, value => {
  localStorage.setItem(THEME_KEY, value ? 'light' : 'dark');
});

watch(userCards, value => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(value));
  } catch {
    showToast('浏览器存储空间不足，图片未保存');
  }
}, { deep: true });

onMounted(async () => {
  await loadServerCards();
  reshuffle(false);
  if (isAdminView.value && isAdminAuthed.value) await loadAdminCards();
  cleanupCanvas = startParticleCanvas();
  window.addEventListener('keydown', handleKeydown);
  window.addEventListener('hashchange', handleHashChange);
});

onBeforeUnmount(() => {
  clearSelectedImages();
  cleanupCanvas();
  window.removeEventListener('keydown', handleKeydown);
  window.removeEventListener('hashchange', handleHashChange);
  clearTimeout(toastTimer);
});

function defaultForm() {
  return {
    cn: '',
    tags: '',
    schoolYear: '',
    currentSchool: '',
    region: '',
    likes: '',
    dislikes: '',
    contact: '',
    font: 'var(--font-cn)'
  };
}

function decorateCard(card, fallbackId) {
  const pair = randomGradientPair();
  return {
    id: card.id || fallbackId || crypto.randomUUID(),
    gradient: card.gradient || pair.gradient,
    pattern: card.pattern || pair.pattern,
    ...card
  };
}

function randomGradientPair() {
  const index = Math.floor(Math.random() * defaultGradients.length);
  return { gradient: defaultGradients[index], pattern: defaultPatterns[index] };
}

function shuffleArray(items) {
  const next = [...items];
  for (let index = next.length - 1; index > 0; index -= 1) {
    const target = Math.floor(Math.random() * (index + 1));
    [next[index], next[target]] = [next[target], next[index]];
  }
  return next;
}

async function reshuffle(animate = true) {
  if (animate) {
    isShuffling.value = true;
    await new Promise(resolve => setTimeout(resolve, 240));
  }
  visibleCards.value = shuffleArray(allCards.value).slice(0, Math.min(9, allCards.value.length));
  revealedContacts.value = new Set();
  await nextTick();
  isShuffling.value = false;
}

function imageLayerStyle(card) {
  if (card.imageUrl) {
    return {
      backgroundImage: `${card.pattern}, url("${card.imageUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    };
  }
  return { background: card.pattern, backgroundSize: 'cover' };
}

function imageCardStyle(card) {
  if (card.imageUrl) {
    return {
      backgroundImage: `${card.gradient}, url("${card.imageUrl}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center'
    };
  }
  return { background: card.gradient };
}

function toggleTheme() {
  isLightMode.value = !isLightMode.value;
}

async function handleHashChange() {
  isAdminView.value = window.location.hash === '#admin';
  if (isAdminView.value && isAdminAuthed.value) await loadAdminCards();
}

function leaveAdminView() {
  window.location.hash = '';
  handleHashChange();
}

async function submitAdminPassword() {
  if (adminPasswordInput.value !== ADMIN_PASSWORD) {
    showToast('后台密码错误');
    return;
  }
  sessionStorage.setItem(ADMIN_AUTH_KEY, 'true');
  isAdminAuthed.value = true;
  adminPasswordInput.value = '';
  await loadAdminCards();
}

function openModal() {
  Object.assign(form, defaultForm());
  isImageMode.value = false;
  clearSelectedImages();
  isModalOpen.value = true;
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  isModalOpen.value = false;
  document.body.style.overflow = '';
}

function handleKeydown(event) {
  if (event.key === 'Escape' && isModalOpen.value) closeModal();
  if (event.key === 'Escape' && selectedCard.value) closeCardPreview();
}

function openCardPreview(card) {
  selectedCard.value = card;
  document.body.style.overflow = 'hidden';
}

function closeCardPreview() {
  selectedCard.value = null;
  if (!isModalOpen.value) document.body.style.overflow = '';
}

function selectDetailFile() {
  detailFileInput.value?.click();
}

function selectImageFile() {
  imageFileInput.value?.click();
}

async function readDetailFile(file) {
  const previewUrl = readSelectedImageFile(file);
  if (!previewUrl) return;
  revokeObjectUrl(detailImageUrl.value);
  detailImageUrl.value = previewUrl;
  detailImageFile.value = file;
}

function readImageFile(file) {
  const previewUrl = readSelectedImageFile(file);
  if (!previewUrl) return '';
  revokeObjectUrl(imageOnlyUrl.value);
  imageOnlyUrl.value = previewUrl;
  imageOnlyFile.value = file;
  return previewUrl;
}

function readSelectedImageFile(file) {
  if (!file) return '';
  if (!file.type.startsWith('image/')) {
    showToast('请选择图片文件');
    return '';
  }
  if (file.size > MAX_IMAGE_BYTES) {
    showToast('图片请控制在 2MB 内');
    return '';
  }
  return URL.createObjectURL(file);
}

function revokeObjectUrl(url) {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
}

function clearSelectedImages() {
  revokeObjectUrl(detailImageUrl.value);
  revokeObjectUrl(imageOnlyUrl.value);
  detailImageUrl.value = '';
  imageOnlyUrl.value = '';
  detailImageFile.value = null;
  imageOnlyFile.value = null;
}

async function submitCard() {
  const newCard = isImageMode.value ? buildImageCard() : buildDetailCard();
  closeModal();

  const saved = await saveCardToServer(newCard);
  if (saved) {
    clearSelectedImages();
    if (isAdminView.value && isAdminAuthed.value) await loadAdminCards();
    showToast('已发送，正在后台进行审核');
  } else {
    showToast('服务器暂不可用，请稍后再试');
  }
}

function buildDetailCard() {
  const tags = (form.tags || '扩列').split(/[,，]/).map(tag => tag.trim()).filter(Boolean).slice(0, 5);
  return decorateCard({
    id: crypto.randomUUID(),
    type: 'detail',
    cn: form.cn || '匿名旅人',
    tags: tags.length ? tags : ['扩列'],
    schoolYear: form.schoolYear,
    currentSchool: form.currentSchool,
    region: form.region,
    likes: form.likes || '热爱生活',
    dislikes: form.dislikes || '暂无',
    contact: form.contact || '暂未填写',
    font: form.font,
    image: Boolean(detailImageFile.value)
  });
}

function buildImageCard() {
  return decorateCard({
    id: crypto.randomUUID(),
    type: 'image',
    floatTag: '新扩列图'
  });
}

async function revealContact(card) {
  revealedContacts.value = new Set([...revealedContacts.value, card.id]);
  try {
    await navigator.clipboard.writeText(card.contact);
    showToast('联系方式已复制');
  } catch {
    showToast('联系方式已显示');
  }
}

function showToast(message) {
  toast.message = message;
  toast.visible = true;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toast.visible = false;
  }, 2200);
}

function loadUserCards() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed.map((card, index) => decorateCard(card, `user-${index}`)) : [];
  } catch {
    return [];
  }
}

async function loadServerCards() {
  try {
    const response = await fetch(API_URL, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error('Unable to load server cards');
    const payload = await response.json();
    if (Array.isArray(payload.cards)) {
      userCards.value = payload.cards.map((card, index) => decorateCard(card, `server-${index}`));
      hasLoadedServer.value = true;
    }
  } catch {
    // Static deployments can still work through localStorage.
  }
}

async function loadAdminCards() {
  if (!isAdminAuthed.value) return;
  adminLoading.value = true;
  try {
    const response = await fetch(`${API_URL}?status=all`, { headers: adminHeaders() });
    if (!response.ok) throw new Error('Unable to load admin cards');
    const payload = await response.json();
    if (Array.isArray(payload.cards)) {
      adminCards.value = payload.cards
        .map((card, index) => decorateCard(card, `admin-${index}`))
        .sort((a, b) => Number(a.status === 'approved') - Number(b.status === 'approved'));
    }
  } catch {
    showToast('后台数据读取失败');
  } finally {
    adminLoading.value = false;
  }
}

async function saveCardToServer(card) {
  try {
    const imageFile = card.type === 'image' ? imageOnlyFile.value : detailImageFile.value;
    const body = new FormData();
    body.append('card', JSON.stringify(card));
    if (imageFile) body.append('image', imageFile, imageFile.name || 'upload-image');

    const response = await fetch(API_URL, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body
    });
    if (!response.ok) throw new Error('Unable to save card');
    const payload = await response.json();
    return payload.card ? decorateCard(payload.card, card.id) : card;
  } catch {
    return null;
  }
}

async function reviewCard(id, status) {
  try {
    const response = await fetch(`${API_URL}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: adminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ status })
    });
    if (!response.ok) throw new Error('Unable to review card');
    await loadAdminCards();
    await loadServerCards();
    await reshuffle(false);
    showToast(status === 'approved' ? '卡片已通过审核' : '卡片已退回待审');
  } catch {
    showToast('审核操作失败');
  }
}

async function deleteCard(id) {
  try {
    const response = await fetch(`${API_URL}/${encodeURIComponent(id)}`, { method: 'DELETE', headers: adminHeaders() });
    if (!response.ok) throw new Error('Unable to delete card');
    await loadAdminCards();
    await loadServerCards();
    await reshuffle(false);
    showToast('卡片已删除');
  } catch {
    showToast('删除失败');
  }
}

function adminHeaders(extra = {}) {
  return {
    Accept: 'application/json',
    'X-Admin-Password': ADMIN_PASSWORD,
    ...extra
  };
}

function startParticleCanvas() {
  const canvas = canvasRef.value;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !ctx) return () => {};

  const spacing = 22;
  let dots = [];
  let width = 0;
  let height = 0;
  let mouseX = -1000;
  let mouseY = -1000;
  let frameId = 0;

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    dots = [];
    const cols = Math.ceil(width / spacing);
    const rows = Math.ceil(height / spacing);
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        dots.push({ x: col * spacing + spacing / 2, y: row * spacing + spacing / 2, base: Math.random() * Math.PI * 2 });
      }
    }
  }

  function move(event) {
    mouseX = event.clientX;
    mouseY = event.clientY;
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const time = performance.now() * 0.001;
    const colorBase = isLightMode.value ? '110, 90, 160' : '175, 150, 230';

    for (const dot of dots) {
      const dx = dot.x - mouseX;
      const dy = dot.y - mouseY;
      const distance = Math.sqrt(dx * dx + dy * dy);
      const mouseFactor = distance < 160 ? (1 - distance / 160) * 0.5 : 0;
      const wave = Math.sin(dot.x * 0.007 + time * 1.6 + dot.base) * 0.5 + Math.cos(dot.y * 0.007 + time * 1.3 + dot.base) * 0.5;
      const alpha = Math.max(0.06, 0.22 + 0.28 * wave + mouseFactor);
      const radius = Math.max(0.7, 1.1 + 0.35 * wave + mouseFactor * 0.8);
      ctx.beginPath();
      ctx.arc(dot.x, dot.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${colorBase}, ${alpha.toFixed(3)})`;
      ctx.fill();
    }
    frameId = requestAnimationFrame(draw);
  }

  resize();
  draw();
  window.addEventListener('resize', resize);
  window.addEventListener('mousemove', move, { passive: true });

  return () => {
    cancelAnimationFrame(frameId);
    window.removeEventListener('resize', resize);
    window.removeEventListener('mousemove', move);
  };
}

const SearchIcon = defineComponent({
  name: 'SearchIcon',
  setup() {
    return () => h('svg', { class: 'frost-icon', viewBox: '0 0 24 24' }, [
      h('circle', { cx: '11', cy: '11', r: '8' }),
      h('line', { x1: '21', y1: '21', x2: '16.65', y2: '16.65' })
    ]);
  }
});

const EyeIcon = defineComponent({
  name: 'EyeIcon',
  setup() {
    return () => h('svg', { class: 'contact-hint-icon', viewBox: '0 0 24 24' }, [
      h('path', { d: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z' }),
      h('circle', { cx: '12', cy: '12', r: '3' })
    ]);
  }
});

const UploadZone = defineComponent({
  name: 'UploadZone',
  props: {
    state: { type: Object, required: true },
    previewUrl: { type: String, default: '' }
  },
  emits: ['select', 'drop-file'],
  setup(props, { emit }) {
    const dragging = ref(false);
    function onDrop(event) {
      event.preventDefault();
      dragging.value = false;
      emit('drop-file', event.dataTransfer?.files?.[0]);
    }
    return () => h('button', {
      type: 'button',
      class: ['upload-zone', { dragging: dragging.value }],
      onClick: () => emit('select'),
      onDragover: event => {
        event.preventDefault();
        dragging.value = true;
      },
      onDragleave: () => {
        dragging.value = false;
      },
      onDrop
    }, props.previewUrl ? [
      h('span', { class: 'upload-preview', style: { backgroundImage: `url(${props.previewUrl})` } }),
      h('span', props.state.title),
      h('small', props.state.subtitle)
    ] : [
      h('svg', { class: 'upload-icon', viewBox: '0 0 24 24' }, [
        h('path', { d: 'M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4' }),
        h('polyline', { points: '17 8 12 3 7 8' }),
        h('line', { x1: '12', y1: '3', x2: '12', y2: '15' })
      ]),
      h('span', props.state.title),
      h('small', props.state.subtitle)
    ]);
  }
});
</script>
