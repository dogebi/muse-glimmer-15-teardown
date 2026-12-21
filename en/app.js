// Muse Glimmer 모델 구조와 GGUF 스냅샷을 화면에 표시하는 정적 탐색기입니다.
const MODEL_PAGE = 'https://huggingface.co/unsloth/Muse-Glimmer-1.5-30B-GGUF';
const layerGrid = document.querySelector('#layer-grid');


function isGlobal(index) { return (index + 1) % 4 === 0; }

for (let index = 0; index < 52; index += 1) {
  const global = isGlobal(index);


  const button = document.createElement('button');
  button.type = 'button';
  button.className = `layer${global ? ' global' : ''}`;
  button.textContent = String(index + 1).padStart(2, '0');
  button.setAttribute('aria-label', `${index + 1}번째 레이어, ${global ? 'global' : 'local'} attention`);
  button.setAttribute('aria-pressed', 'false');
  button.addEventListener('click', () => selectLayer(index));
  layerGrid.append(button);
}

function selectLayer(index) {
  const global = isGlobal(index);
  document.querySelectorAll('.layer').forEach((button, position) => {
    const active = position === index;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  document.querySelector('#layer-number').textContent = `LAYER ${String(index + 1).padStart(2, '0')}`;
  document.querySelector('#layer-title').textContent = global ? 'Global attention' : 'Local attention';
  document.querySelector('#layer-description').textContent = global
    ? '네 번째 레이어마다 전체 문맥을 참조하는 global attention이 배치됩니다. 52개 레이어 중 13개입니다.'
    : '2,048 토큰 슬라이딩 윈도 안에서 작동하는 local attention입니다. 52개 레이어 중 39개입니다.';
  document.querySelector('#layer-window').textContent = global ? 'Full context' : '2,048 tokens';
}
selectLayer(0);

const fileRows = document.querySelector('#file-rows');
const fileCount = document.querySelector('#file-count');
const revision = document.querySelector('#revision');
let snapshot;
let selectedKind = 'model';

function decimalGB(bytes) { return `${(bytes / 1e9).toFixed(2)} GB`; }
function fileLabel(name) { return name.replace('Muse-Glimmer-1.5-30B-', '').replace('.gguf', ''); }

function renderFiles() {
  fileRows.replaceChildren();
  const files = snapshot.files.filter(file => file.kind === selectedKind).sort((a, b) => a.bytes - b.bytes);
  const role = { model: 'MODEL', projector: 'VISION', drafter: 'DRAFT' }[selectedKind];
  for (const file of files) {
    const row = document.createElement('tr');
    const name = document.createElement('td');
    const size = document.createElement('td');
    const type = document.createElement('td');
    const linkCell = document.createElement('td');
    const link = document.createElement('a');
    name.textContent = fileLabel(file.name);
    name.title = file.name;
    size.textContent = decimalGB(file.bytes);
    type.textContent = role;
    link.href = `${MODEL_PAGE}/blob/${snapshot.revision}/${file.name.split('/').map(encodeURIComponent).join('/')}`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = '↗';
    link.setAttribute('aria-label', `${file.name} Hugging Face에서 보기`);
    linkCell.append(link);
    row.append(name, size, type, linkCell);
    fileRows.append(row);
  }
  fileCount.textContent = `${files.length} files / ${snapshot.files.length} total GGUF`;
  revision.textContent = `HF revision ${snapshot.revision.slice(0, 12)}`;
}

document.querySelectorAll('.filter').forEach(button => {
  button.addEventListener('click', () => {
    selectedKind = button.dataset.kind;
    document.querySelectorAll('.filter').forEach(item => {
      const active = item === button;
      item.classList.toggle('active', active);
      item.setAttribute('aria-pressed', String(active));
    });
    if (snapshot) renderFiles();
  });
});

fetch('model-snapshot.json')
  .then(response => {
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  })
  .then(data => { snapshot = data; renderFiles(); })
  .catch(() => { fileCount.textContent = '파일 스냅샷을 불러오지 못했습니다. 웹 서버에서 다시 열어주세요.'; });

const memoryInput = document.querySelector('#memory-input');
function renderMemory() {
  const gb = Number(memoryInput.value);
  document.querySelector('#memory-value').textContent = `${gb} GB`;
  document.querySelector('#memory-result').textContent = gb < 17
    ? '4비트 짧은 대화 기준 추정치인 약 17 GB보다 작습니다. 더 작은 양자화 또는 추가 메모리를 검토하세요.'
    : '4비트 짧은 대화 기준 추정치인 약 17 GB 이상입니다. KV 캐시와 비전 projector를 위한 여유를 별도로 확인하세요.';
}
memoryInput.addEventListener('input', renderMemory);
renderMemory();

const navLinks = document.querySelectorAll('.toc a');
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      navLinks.forEach(link => {
        if (link.getAttribute('href') === `#${entry.target.id}`) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    }
  }, { rootMargin: '-20% 0px -70% 0px' });
  document.querySelectorAll('main section[id]').forEach(section => observer.observe(section));
}

/* Theme toggle + wide-table scroll wrappers.
   Load with defer, after the markup:
     <script src="theme.js" defer></script>
   and put one button in the topbar's right cell:
     <button class="themebtn" type="button" data-theme-toggle
             aria-label="Toggle dark mode"><span class="moon" aria-hidden="true"></span><span class="sun" aria-hidden="true"></span></button>
   Views: light · dark · following the device (default, nothing stored).
   Clicking cycles light <-> dark and stores the choice; shift-click clears it
   and hands control back to the OS setting. */
(function () {
  var root = document.documentElement;
  var KEY = 'theme';

  function read() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }
  function write(v) {
    try { v ? localStorage.setItem(KEY, v) : localStorage.removeItem(KEY); } catch (e) {}
  }
  function isDark() {
    var forced = root.getAttribute('data-theme');
    if (forced === 'dark') return true;
    if (forced === 'light') return false;
    /* dark-first stylesheet (styles.fileos.css): <html data-theme-default="dark">
       makes dark the resting state whatever the OS says. */
    if (root.getAttribute('data-theme-default') === 'dark') return true;
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  /* the address bar / status bar colour has to follow too, or a dark page
     keeps a light chrome. Two tags are emitted in <head> with media queries;
     when the reader forces a theme we rewrite both. */
  function recolor() {
    var dark = isDark();
    var forced = root.getAttribute('data-theme');
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    if (!metas.length) {
      var m = document.createElement('meta');
      m.name = 'theme-color';
      document.head.appendChild(m);
      metas = [m];
    }
    for (var i = 0; i < metas.length; i++) {
      if (forced) {
        metas[i].setAttribute('content', dark ? '#0c0b14' : '#f6f5fa');
        metas[i].removeAttribute('media');
      } else {
        metas[i].setAttribute('content', i === 0 ? '#f6f5fa' : '#0c0b14');
        metas[i].setAttribute('media', i === 0 ? '(prefers-color-scheme: light)' : '(prefers-color-scheme: dark)');
      }
    }
  }

  function label(btn) {
    var dark = isDark();
    var forced = root.getAttribute('data-theme');
    btn.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    btn.setAttribute('title', forced ? '' : 'Following the device setting');
    btn.setAttribute('aria-pressed', dark ? 'true' : 'false');
  }

  function sync() {
    var btn = document.querySelector('[data-theme-toggle]');
    if (btn) label(btn);
    recolor();
  }

  document.addEventListener('click', function (ev) {
    var btn = ev.target.closest && ev.target.closest('[data-theme-toggle]');
    if (!btn) return;
    if (ev.shiftKey) {
      write(null);
      root.removeAttribute('data-theme');
    } else {
      var next = isDark() ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      write(next);
    }
    sync();
  });

  if (window.matchMedia) {
    var mq = window.matchMedia('(prefers-color-scheme: dark)');
    var onChange = function () { if (!root.getAttribute('data-theme')) sync(); };
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else if (mq.addListener) mq.addListener(onChange);
  }

  /* Wide data tables scroll inside their own box; shrinking the type to fit a
     phone is what makes a teardown table unreadable. Two-column tables are
     already narrow enough and are left alone. */
  function wrapTables() {
    var tables = document.querySelectorAll('main table');
    for (var i = 0; i < tables.length; i++) {
      var t = tables[i];
      if (t.parentNode.classList && t.parentNode.classList.contains('tablewrap')) continue;
      var cols = t.querySelectorAll('thead th').length || (t.querySelector('tr') || {children: []}).children.length;
      if (cols <= 2) continue;
      var box = document.createElement('div');
      box.className = 'tablewrap';
      t.parentNode.insertBefore(box, t);
      box.appendChild(t);
    }
  }

  function init() { wrapTables(); sync(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
