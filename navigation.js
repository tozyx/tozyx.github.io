const translations = {
  zh: {
    profile: 'GitHub 主页',
    showcase: '站点',
    browse: '浏览站点',
    switcher: '切换站点',
    pianoSummary: '编辑乐谱、在线练琴，或在 Windows 上演奏。',
    pianoArtAlt: 'GenshinPiano 乐谱编辑器，蓝色音符排列在钢琴卷帘网格上',
    pianoAction: '进入官网',
    pianoSource: '查看 GenshinPiano 源码',
    isaacTitle: ['以撒的结合', '成就清单'],
    isaacSummary: '查找解锁条件，记录成就进度，支持 Steam 和存档导入。',
    isaacAction: '打开清单',
    isaacSource: '查看以撒的结合成就清单源码',
    isaacShort: '以撒成就',
    source: '源码',
  },
  en: {
    profile: 'GitHub profile',
    showcase: 'Websites',
    browse: 'Browse websites',
    switcher: 'Switch websites',
    pianoSummary: 'Edit scores, practice online, and play on Windows.',
    pianoArtAlt: 'GenshinPiano score editor with blue notes on a piano roll grid',
    pianoAction: 'Visit website',
    pianoSource: 'View GenshinPiano source code',
    isaacTitle: ['Isaac', 'Achievements'],
    isaacSummary: 'Find unlock requirements, track achievements, and import progress from Steam or a save file.',
    isaacAction: 'Open checklist',
    isaacSource: 'View Isaac Achievements source code',
    isaacShort: 'Isaac Achievements',
    source: 'Source code',
  },
};

const preferenceKey = 'tozyx-language';
const languageButton = document.querySelector('#language');
const pianoLink = document.querySelector('#piano-link');
const pianoArt = document.querySelector('.piano-art img');
const descriptionMeta = document.querySelector('meta[name="description"]');
const metadata = {
  zh: { title: document.title, description: descriptionMeta.content },
  en: {
    title: 'tozyx Projects | GenshinPiano and Isaac Achievements',
    description: 'Explore GenshinPiano for score editing and online practice, or use the Isaac Achievements checklist to find unlock requirements and track your progress.',
  },
};

function chooseLanguage() {
  try {
    const saved = localStorage.getItem(preferenceKey);
    if (saved === 'zh' || saved === 'en') return saved;
  } catch {
    // The browser language still works when storage is unavailable.
  }
  const preferred = navigator.languages?.length ? navigator.languages : [navigator.language];
  for (const language of preferred) {
    const code = language?.toLowerCase().split('-')[0];
    if (code === 'zh' || code === 'en') return code;
  }
  return 'en';
}

function applyLanguage(locale) {
  const strings = translations[locale];
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en';
  document.title = metadata[locale].title;
  descriptionMeta.content = metadata[locale].description;
  for (const element of document.querySelectorAll('[data-text]')) {
    const value = strings[element.dataset.text];
    if (Array.isArray(value)) {
      element.replaceChildren(...value.map(line => {
        const span = document.createElement('span');
        span.className = 'title-line';
        span.textContent = line;
        return span;
      }));
    } else {
      element.textContent = value;
    }
  }
  for (const element of document.querySelectorAll('[data-label]')) {
    element.setAttribute('aria-label', strings[element.dataset.label]);
  }
  pianoLink.href = 'https://tozyx.github.io/GenshinPianoPage/' + (locale === 'en' ? 'en/' : '');
  pianoArt.src = locale === 'en' ? 'assets/piano-en.png' : 'assets/piano-zh.png';
  pianoArt.alt = strings.pianoArtAlt;
  languageButton.textContent = locale === 'en' ? '中文' : 'EN';
  languageButton.lang = locale === 'en' ? 'zh-CN' : 'en';
  languageButton.setAttribute('aria-label', locale === 'en' ? '切换至中文' : 'Switch to English');
}

let locale = chooseLanguage();
applyLanguage(locale);
languageButton.hidden = false;
languageButton.addEventListener('click', () => {
  locale = locale === 'zh' ? 'en' : 'zh';
  applyLanguage(locale);
  try {
    localStorage.setItem(preferenceKey, locale);
  } catch {
    // Keep the selection for the current visit.
  }
});

const viewport = document.querySelector('#slides');
const switcher = document.querySelector('#switcher');
const switches = [...switcher.querySelectorAll('button')];
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let active = 0;

function updateActive(index) {
  active = index;
  switcher.style.setProperty('--selected', String(index));
  switches.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
}

function closestSlide() {
  return Math.max(0, Math.min(switches.length - 1, Math.round(viewport.scrollLeft / viewport.clientWidth)));
}

function selectSlide(index) {
  viewport.scrollTo({
    left: index * viewport.clientWidth,
    behavior: reduceMotion.matches ? 'instant' : 'smooth',
  });
}

switcher.hidden = false;
switches.forEach((button, i) => button.addEventListener('click', () => selectSlide(i)));
viewport.addEventListener('scroll', () => {
  const index = closestSlide();
  if (index !== active) updateActive(index);
}, { passive: true });

document.querySelector('.showcase').addEventListener('keydown', event => {
  const target = {
    ArrowLeft: Math.max(0, active - 1),
    ArrowRight: Math.min(switches.length - 1, active + 1),
    Home: 0,
    End: switches.length - 1,
  }[event.key];
  if (target === undefined || event.altKey || event.ctrlKey || event.metaKey) return;
  event.preventDefault();
  selectSlide(target);
});

let drag = null;
viewport.addEventListener('pointerdown', event => {
  if (event.pointerType !== 'mouse' || event.button !== 0 || event.target.closest('.copy')) return;
  drag = { id: event.pointerId, x: event.clientX, scroll: viewport.scrollLeft, from: closestSlide() };
  viewport.setPointerCapture(event.pointerId);
});
viewport.addEventListener('pointermove', event => {
  if (drag?.id !== event.pointerId) return;
  const distance = event.clientX - drag.x;
  if (Math.abs(distance) > 6) viewport.classList.add('is-dragging');
  if (viewport.classList.contains('is-dragging')) viewport.scrollLeft = drag.scroll - distance;
});
function endDrag(event) {
  if (drag?.id !== event.pointerId) return;
  const distance = drag.x - event.clientX;
  const destination = event.type === 'pointerup' && Math.abs(distance) > 60
    ? Math.max(0, Math.min(switches.length - 1, drag.from + Math.sign(distance)))
    : closestSlide();
  drag = null;
  if (!viewport.classList.contains('is-dragging')) return;
  viewport.classList.remove('is-dragging');
  selectSlide(destination);
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) viewport.addEventListener(event, endDrag);
