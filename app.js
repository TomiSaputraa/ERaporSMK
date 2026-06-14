const FALLBACK_CONFIG = {
  appName: 'Erapor Access',
  schoolName: 'SMK Dharma Bhakti 1 Jambi',
  description: 'Akses Erapor melalui link stabil yang otomatis dialihkan.',
  targetUrl: '',
  autoRedirect: false,
  autoRedirectDelay: 5,
  checkInterval: 60000
};

const STORAGE_KEY = 'eraporAccessTargetUrl';
const state = {
  config: FALLBACK_CONFIG,
  redirectTimer: null,
  checkTimer: null,
  isChecking: false
};

const els = {
  statusBadge: document.getElementById('statusBadge'),
  badgeText: document.querySelector('.badge-text'),
  appName: document.getElementById('appName'),
  schoolName: document.getElementById('schoolName'),
  description: document.getElementById('description'),
  targetUrl: document.getElementById('targetUrl'),
  openBtn: document.getElementById('openBtn'),
  copyBtn: document.getElementById('copyBtn'),
  checkBtn: document.getElementById('checkBtn'),
  redirectBox: document.getElementById('redirectBox'),
  countdown: document.getElementById('countdown'),
  cancelRedirectBtn: document.getElementById('cancelRedirectBtn'),
  qr: document.getElementById('qr'),
  qrHint: document.getElementById('qrHint'),
  targetInput: document.getElementById('targetInput'),
  targetForm: document.getElementById('targetForm'),
  resetBtn: document.getElementById('resetBtn'),
  formMessage: document.getElementById('formMessage'),
  lastChecked: document.getElementById('lastChecked')
};

const icons = {
  copy: `<svg class="icon-copy" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`,
  check: `<svg class="icon-check" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>`,
  success: `<svg class="icon-success" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
  loader: `<svg class="spin-slow" xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="2" x2="12" y2="6"></line><line x1="12" y1="18" x2="12" y2="22"></line><line x1="4.93" y1="4.93" x2="7.76" y2="7.76"></line><line x1="16.24" y1="16.24" x2="19.07" y2="19.07"></line><line x1="2" y1="12" x2="6" y2="12"></line><line x1="18" y1="12" x2="22" y2="12"></line><line x1="4.93" y1="19.07" x2="7.76" y2="16.24"></line><line x1="16.24" y1="7.76" x2="19.07" y2="4.93"></line></svg>`
};

init();

async function init() {
  state.config = await loadConfig();
  bindEvents();
  render();

  if (hasTarget(state.config.targetUrl)) {
    checkStatus();
    startPeriodicCheck();
    scheduleAutoRedirect();
  }
}

function bindEvents() {
  els.openBtn.addEventListener('click', openTarget);
  els.copyBtn.addEventListener('click', copyTarget);
  els.checkBtn.addEventListener('click', checkStatus);
  els.cancelRedirectBtn.addEventListener('click', cancelRedirect);
  els.targetForm.addEventListener('submit', saveTemporaryTarget);
  els.resetBtn.addEventListener('click', resetTemporaryTarget);
}

async function loadConfig() {
  let config = { ...FALLBACK_CONFIG };

  // try {
  try {
    // const response = await fetch('./config.json', { cache: 'no-store' });
    const response = await fetch('https://api.jsonbin.io/v3/b/6a2f0036f5f4af5e29f16a2c', { cache: 'no-store' });
    if (!response.ok) throw new Error('Config tidak bisa dibaca');
    const data = await response.json();
    // JSONBin versi 3 membungkus data asli di dalam objek "record"
    const fetchedConfig = data.record ? data.record : data;

    config = { ...config, ...fetchedConfig };
    // config = { ...config, ...(await response.json()) };
  } catch (error) {
    config = { ...config };
  }

  const savedTarget = localStorage.getItem(STORAGE_KEY);
  if (savedTarget && normalizeUrl(savedTarget)) {
    config.targetUrl = normalizeUrl(savedTarget);
  }

  return config;
}

function render() {
  els.appName.textContent = state.config.appName || FALLBACK_CONFIG.appName;
  els.schoolName.textContent = state.config.schoolName || FALLBACK_CONFIG.schoolName;
  els.description.textContent = state.config.description || FALLBACK_CONFIG.description;
  els.targetInput.value = state.config.targetUrl || '';

  const target = state.config.targetUrl;

  if (!hasTarget(target)) {
    setStatus('warn', 'Belum Diatur');
    els.targetUrl.textContent = 'Target belum diatur';
    els.openBtn.disabled = true;
    els.copyBtn.disabled = true;
    els.checkBtn.disabled = true;
    els.qr.innerHTML = '';
    els.qrHint.textContent = 'Isi target URL di config.json atau pada pengaturan admin di bawah.';
    els.redirectBox.classList.add('hidden');
    return;
  }

  els.targetUrl.textContent = target;
  els.openBtn.disabled = false;
  els.copyBtn.disabled = false;
  els.checkBtn.disabled = false;
  generateQr(target);
}

function generateQr(url) {
  els.qr.innerHTML = '';

  if (!window.QRCode) {
    els.qrHint.textContent = 'Library QRCode gagal dimuat.';
    return;
  }

  new QRCode(els.qr, {
    text: url,
    width: 180,
    height: 180,
    colorDark: '#0f172a',
    colorLight: '#ffffff',
    correctLevel: QRCode.CorrectLevel.H
  });

  els.qrHint.textContent = 'Scan QR code ini untuk akses di perangkat lain.';
}

function openTarget() {
  const target = state.config.targetUrl;
  if (!hasTarget(target)) return;
  window.location.href = target;
}

async function copyTarget() {
  const target = state.config.targetUrl;
  if (!hasTarget(target)) return;

  const btnHtml = els.copyBtn.innerHTML;

  try {
    await navigator.clipboard.writeText(target);
    showCopySuccess();
  } catch (error) {
    const textarea = document.createElement('textarea');
    textarea.value = target;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand('copy');
    textarea.remove();
    showCopySuccess();
  }

  function showCopySuccess() {
    els.copyBtn.innerHTML = `${icons.success} <span class="btn-text">Tersalin!</span>`;
    els.copyBtn.classList.add('success-state');

    setTimeout(() => {
      els.copyBtn.innerHTML = btnHtml;
      els.copyBtn.classList.remove('success-state');
    }, 2000);
  }
}

async function checkStatus() {
  const target = state.config.targetUrl;
  if (!hasTarget(target) || state.isChecking) return;

  state.isChecking = true;
  setStatus('warn', 'Mengecek...');

  const btnHtml = els.checkBtn.innerHTML;
  els.checkBtn.disabled = true;
  els.checkBtn.innerHTML = `${icons.loader} <span class="btn-text">Mengecek...</span>`;

  try {
    await fetchWithTimeout(target, 8000);
    setStatus('online', 'Online');
    els.lastChecked.textContent = `Terakhir dicek: ${new Date().toLocaleString('id-ID')}`;
  } catch (error) {
    setStatus('offline', 'Offline');
    els.lastChecked.textContent = `Terakhir dicek: ${new Date().toLocaleString('id-ID')}`;
  } finally {
    state.isChecking = false;
    els.checkBtn.disabled = false;
    els.checkBtn.innerHTML = btnHtml;
  }
}

async function fetchWithTimeout(url, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    const response = await fetch(url, {
      method: 'HEAD',
      mode: 'no-cors',
      cache: 'no-store',
      signal: controller.signal
    });

    if (!response.ok && response.type !== 'opaque') {
      throw new Error('Status tidak aktif');
    }
  } finally {
    clearTimeout(timer);
  }
}

function scheduleAutoRedirect() {
  clearRedirect();

  if (!state.config.autoRedirect) return;

  let delay = Number(state.config.autoRedirectDelay) || 5;
  delay = Math.max(1, delay);

  els.redirectBox.classList.remove('hidden');
  els.countdown.textContent = delay;

  state.redirectTimer = setInterval(() => {
    delay -= 1;
    els.countdown.textContent = delay;

    if (delay <= 0) {
      openTarget();
      clearRedirect();
    }
  }, 1000);
}

function clearRedirect() {
  if (state.redirectTimer) {
    clearInterval(state.redirectTimer);
    state.redirectTimer = null;
  }

  els.redirectBox.classList.add('hidden');
}

function cancelRedirect() {
  clearRedirect();
}

function startPeriodicCheck() {
  if (state.checkTimer) clearInterval(state.checkTimer);

  const interval = Number(state.config.checkInterval) || FALLBACK_CONFIG.checkInterval;
  if (interval <= 0) return;

  state.checkTimer = setInterval(() => {
    checkStatus();
  }, interval);
}

function saveTemporaryTarget(event) {
  event.preventDefault();

  const target = normalizeUrl(els.targetInput.value);
  if (!target) {
    setFormMessage('URL tidak valid. Masukkan domain atau URL.', 'error');
    return;
  }

  state.config.targetUrl = target;
  localStorage.setItem(STORAGE_KEY, target);
  render();
  scheduleAutoRedirect();
  startPeriodicCheck();
  checkStatus();
  setFormMessage('Target disimpan sementara di browser ini.', 'success');
}

function resetTemporaryTarget() {
  localStorage.removeItem(STORAGE_KEY);
  loadConfig().then((config) => {
    state.config = config;
    render();
    clearRedirect();
    setFormMessage('Simpanan sementara dihapus.', 'success');
  });
}

function setStatus(type, text) {
  els.statusBadge.className = `badge ${type}`;
  if (els.badgeText) {
    els.badgeText.textContent = text;
  }
}

function setFormMessage(text, type) {
  els.formMessage.textContent = text;
  els.formMessage.style.color = type === 'error' ? 'var(--danger)' : type === 'success' ? 'var(--success)' : 'var(--text-muted)';
}

function hasTarget(value) {
  return Boolean(normalizeUrl(value));
}

function normalizeUrl(value) {
  if (!value) return '';

  let trimmed = String(value).trim();
  if (!trimmed) return '';

  if (!/^https?:\/\//i.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }

  return trimmed;
}
