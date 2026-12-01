// Практична робота №12 — Canvas-графік динаміки настрою, варіант 3: трекер настрою.
// Практикум 11 — IndexedDB замість localStorage; дані для графіка беремо з того самого масиву записів.
// Практикум 10 — бібліотеки й фреймворки (Vue 3).
// Вибрано Vue 3 (CDN, без збірки): шаблон близький до звичайного HTML, не потрібні JSX і Babel,
// а computed-властивості точно відповідають завданню про похідне значення emoji.
// Список історії записів тепер рендерить компонент MoodEntry; форма (п. 8) і запит до API (п. 9) лишились без змін.

console.log('script.js підключено');

// Повідомлення про помилку сховища (IndexedDB) і елементи підсумку в блоці «Статистика».
const storageStatus = document.querySelector('#storage-status');
const avgMoodOutput = document.querySelector('#avg-mood');
const entriesCountOutput = document.querySelector('#entries-count');

// Блок «Записи із сервера» (практикум 9): контейнер списку, повідомлення про стан і кнопка.
const remoteContainer = document.querySelector('#remote-history');
const remoteStatus = document.querySelector('#remote-status');
const refreshButton = document.querySelector('#refresh-remote');

// Форма додавання запису, її поля, повідомлення про помилку й лічильник символів нотатки.
const form = document.querySelector('#mood-form');
const dateInput = document.querySelector('#mood-date');
const moodInput = document.querySelector('#mood-value');
const noteInput = document.querySelector('#mood-note');
const moodError = document.querySelector('#mood-error');
const noteCounter = document.querySelector('#note-counter');

// Назви рівнів настрою 1–5 (індекс = рівень − 1) і відповідні ключі для CSS-класів.
const MOOD_LABELS = ['Жахливий', 'Поганий', 'Нейтральний', 'Добрий', 'Чудовий'];
const MOOD_KEYS = ['terrible', 'bad', 'neutral', 'good', 'great'];

// Стрілкова функція: повертає текстову назву рівня настрою (1–5).
const moodToLabel = mood => MOOD_LABELS[mood - 1] ?? 'Невідомий рівень';

// Рахує середній настрій за період: цикл for накопичує суму, далі ділимо на кількість.
function averageMood(records) {
  let sum = 0;
  for (let i = 0; i < records.length; i++) {
    sum += records[i].mood;
  }
  return sum / records.length;
}

// Перетворює дату з формату 2026-09-15 на «15 вересня 2026».
const formatDate = isoDate =>
  new Date(isoDate).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' })
    .replace(' р.', '');

// Універсальний рендер карток у вказаний контейнер (функція з практикуму 7, узагальнена):
// очищає контейнер і для кожного елемента створює картку — мітка, h3, p і, за потреби, додатковий рядок.
// item: { label, title, text, meta?, mood? }. Якщо mood задано — картка отримує data-mood і класи рівня настрою.
function renderCards(container, items) {
  container.innerHTML = '';

  items.forEach(item => {
    const card = document.createElement('article');
    const moodLabel = document.createElement('span');
    const title = document.createElement('h3');
    const note = document.createElement('p');

    moodLabel.className = 'card__mood-label';
    moodLabel.textContent = item.label;
    title.textContent = item.title;
    note.textContent = item.text;

    card.classList.add('card');
    if (item.mood) {
      card.dataset.mood = item.mood;
      card.classList.add(`card--${MOOD_KEYS[item.mood - 1]}`);
      card.classList.add(item.mood >= 3 ? 'good' : 'hard');
    } else {
      card.classList.add('card--neutral');
    }

    card.append(moodLabel, title, note);

    if (item.meta) {
      const meta = document.createElement('p');
      meta.className = 'card__meta';
      meta.textContent = item.meta;
      card.append(meta);
    }

    container.append(card);
  });
}

// Стару функцію renderMoodHistory (ручний рендер через createElement з практикуму 7) ЗАМІНЕНО
// компонентом MoodEntry нижче: Vue сам перемальовує список, коли змінюється масив entries.
// Функцію renderCards залишено лише для блоку «Записи із сервера» (практикум 9).

// Оновлює підсумки в блоці «Статистика»: змінює вміст уже наявних елементів.
function updateSummary(records) {
  if (records.length === 0) {
    entriesCountOutput.textContent = 'Усього записів: 0';
    avgMoodOutput.textContent = 'Середній настрій: —';
    return;
  }
  const average = averageMood(records);
  entriesCountOutput.textContent = `Усього записів: ${records.length}`;
  avgMoodOutput.textContent =
    `Середній настрій: ${average.toFixed(2)} (${moodToLabel(Math.round(average))})`;
}

// ===== Практикум 10: Vue 3 =====

// Компонент одного запису. Дані приходять через props, глобальних змінних компонент не читає.
// emoji, назва рівня та класи — похідні (computed) значення: вони виводяться з props.mood
// і ніде окремо не зберігаються, тому не можуть розійтися з числом настрою.
const MoodEntry = {
  props: {
    date: { type: String, required: true },
    mood: { type: Number, required: true },
    note: { type: String, default: '' }
  },
  computed: {
    emoji() {
      return ['😢', '🙁', '😐', '🙂', '😄'][this.mood - 1] ?? '❔';
    },
    label() {
      return moodToLabel(this.mood);
    },
    moodKey() {
      return MOOD_KEYS[this.mood - 1];
    },
    prettyDate() {
      return formatDate(this.date);
    }
  },
  template: `
    <article class="card" :class="['card--' + moodKey, mood >= 3 ? 'good' : 'hard']" :data-mood="mood">
      <span class="card__mood-label">
        <span class="card__emoji" aria-hidden="true">{{ emoji }}</span>{{ label }}
      </span>
      <h3>{{ prettyDate }}</h3>
      <p>{{ note || 'Без нотатки' }}</p>
    </article>`
};

// ===== Практикум 12: Canvas-графік динаміки настрою =====

// Полотно графіка (розміри width/height задано в розмітці), 2D-контекст і елементи керування.
const chartCanvas = document.querySelector('#mood-chart');
const chartCtx = chartCanvas.getContext('2d');
const chartCountSelect = document.querySelector('#chart-count');
const chartReplayButton = document.querySelector('#chart-replay');
const chartCaption = document.querySelector('#chart-caption');

const CHART_PADDING = { left: 48, right: 28, top: 28, bottom: 52 };
const CHART_DURATION = 900; // тривалість «малювання» лінії, мс

let chartRecords = [];   // останні N записів, які зараз показано на графіку
let chartFrameId = null; // id запланованого кадру requestAnimationFrame (null — анімації немає)
let chartHoverIndex = -1; // індекс точки під курсором (-1 — немає)

// Читає значення CSS-змінної (кольори графіка беремо з тих самих токенів, що й решта сторінки).
const cssVar = name => getComputedStyle(document.documentElement).getPropertyValue(name).trim();

// Плавне сповільнення в кінці анімації.
const easeOutCubic = t => 1 - Math.pow(1 - t, 3);

// Беремо з масиву записів останні n за датою (від старих до нових) — саме в такому порядку їх малюємо.
function lastRecords(records, n) {
  return [...records]
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
    .slice(-n);
}

// Перетворює запис у координати точки на полотні: настрій 1–5 → вісь Y, порядок запису → вісь X.
function chartPoint(record, index, total) {
  const plotWidth = chartCanvas.width - CHART_PADDING.left - CHART_PADDING.right;
  const plotHeight = chartCanvas.height - CHART_PADDING.top - CHART_PADDING.bottom;
  const x = total === 1
    ? CHART_PADDING.left + plotWidth / 2
    : CHART_PADDING.left + (plotWidth * index) / (total - 1);
  const y = CHART_PADDING.top + (plotHeight * (5 - record.mood)) / 4;
  return { x, y };
}

// Сітка, підписи рівнів настрою (вісь Y) і дат (вісь X): малюються в кожному кадрі.
function drawChartGrid() {
  const ctx = chartCtx;
  const { width, height } = chartCanvas;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#3d3748';
  ctx.strokeStyle = '#d9d4e2';
  ctx.lineWidth = 1;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'right';

  for (let level = 1; level <= 5; level++) {
    const y = CHART_PADDING.top + ((height - CHART_PADDING.top - CHART_PADDING.bottom) * (5 - level)) / 4;
    ctx.beginPath();
    ctx.moveTo(CHART_PADDING.left, y);
    ctx.lineTo(width - CHART_PADDING.right, y);
    ctx.stroke();
    ctx.fillText(String(level), CHART_PADDING.left - 10, y);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  chartRecords.forEach((record, index) => {
    const { x } = chartPoint(record, index, chartRecords.length);
    const label = new Date(record.date).toLocaleDateString('uk-UA', { day: '2-digit', month: '2-digit' });
    ctx.fillText(label, x, height - CHART_PADDING.bottom + 12);
  });
}

// Підказка біля точки під курсором: дата, число й назва настрою.
function drawChartTooltip(point, record) {
  const ctx = chartCtx;
  const text = `${formatDate(record.date)} · ${record.mood} — ${moodToLabel(record.mood)}`;
  ctx.font = '600 15px system-ui, sans-serif';
  const boxWidth = ctx.measureText(text).width + 20;
  const boxHeight = 30;
  const boxX = Math.min(Math.max(point.x - boxWidth / 2, 6), chartCanvas.width - boxWidth - 6);
  const boxY = point.y - boxHeight - 14 < 4 ? point.y + 14 : point.y - boxHeight - 14;

  ctx.fillStyle = '#2e2a35';
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, boxX + boxWidth / 2, boxY + boxHeight / 2);
}

// Малює один кадр. progress (0…1) — яку частину ламаної вже «проведено»; 1 — графік повністю готовий.
function drawChartFrame(progress) {
  const ctx = chartCtx;
  ctx.clearRect(0, 0, chartCanvas.width, chartCanvas.height);

  if (chartRecords.length === 0) {
    ctx.fillStyle = '#3d3748';
    ctx.font = '16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Поки немає записів для графіка', chartCanvas.width / 2, chartCanvas.height / 2);
    return;
  }

  drawChartGrid();

  const total = chartRecords.length;
  const points = chartRecords.map((record, index) => chartPoint(record, index, total));
  const reach = progress * (total - 1); // скільки відрізків ламаної вже пройдено

  // Ламана лінія по точках: повні відрізки + частина поточного.
  if (total > 1) {
    ctx.save();
    ctx.strokeStyle = cssVar('--color-primary') || '#5b4a8a';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < total; i++) {
      if (reach >= i) {
        ctx.lineTo(points[i].x, points[i].y);
      } else if (reach > i - 1) {
        const part = reach - (i - 1);
        ctx.lineTo(
          points[i - 1].x + (points[i].x - points[i - 1].x) * part,
          points[i - 1].y + (points[i].y - points[i - 1].y) * part
        );
        break;
      } else {
        break;
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  // Точки: кольори беремо з палітри рівнів настрою; точка з'являється, коли лінія до неї дійшла.
  points.forEach((point, index) => {
    if (total > 1 && reach < index) return;
    const key = MOOD_KEYS[chartRecords[index].mood - 1];
    const radius = (index === chartHoverIndex ? 9 : 7) * (total === 1 ? Math.max(progress, 0.01) : 1);
    ctx.beginPath();
    ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = cssVar(`--mood-${key}-bg`);
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = cssVar(`--mood-${key}-fg`);
    ctx.stroke();
  });

  if (progress >= 1 && chartHoverIndex >= 0) {
    drawChartTooltip(points[chartHoverIndex], chartRecords[chartHoverIndex]);
  }
}

// Цикл анімації: requestAnimationFrame викликає step перед кожним перемальовуванням екрана.
// У кожному кадрі рахуємо прогрес за часом, чистимо полотно (clearRect у drawChartFrame) і малюємо знову.
// Коли прогрес досяг 1 — нового кадру не замовляємо: цикл зупиняється й не навантажує сторінку.
function animateChart() {
  cancelAnimationFrame(chartFrameId); // не запускаємо два цикли одночасно
  chartFrameId = null;

  // Якщо користувач просить менше анімацій у системі — показуємо одразу готовий графік.
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    drawChartFrame(1);
    return;
  }

  const startTime = performance.now();
  function step(now) {
    const t = Math.min(Math.max((now - startTime) / CHART_DURATION, 0), 1);
    drawChartFrame(easeOutCubic(t));
    chartFrameId = t < 1 ? requestAnimationFrame(step) : null;
  }
  chartFrameId = requestAnimationFrame(step);
}

// Оновлює графік під поточні дані: бере останні N записів (N — з поля вибору) і запускає анімацію.
// Викликається при завантаженні даних, додаванні запису, зміні N і по кнопці «Повторити анімацію».
function updateChart(records) {
  chartRecords = lastRecords(records, Number(chartCountSelect.value));
  chartHoverIndex = -1;

  if (chartRecords.length === 0) {
    cancelAnimationFrame(chartFrameId);
    chartFrameId = null;
    drawChartFrame(1);
    chartCaption.textContent = 'Додайте перший запис, і тут з\'явиться графік.';
    chartCanvas.setAttribute('aria-label', 'Графік динаміки настрою: записів поки немає');
    return;
  }

  const summary = chartRecords.map(r => `${formatDate(r.date)} — ${r.mood}`).join('; ');
  chartCaption.textContent = `Показано останніх записів: ${chartRecords.length} з ${records.length}. Рівні: 1 — жахливий, 5 — чудовий.`;
  chartCanvas.setAttribute('aria-label', `Графік динаміки настрою. ${summary}`);
  animateChart();
}

// Керування: вибір кількості записів, повтор анімації та підказка при наведенні миші на точку.
chartCountSelect.addEventListener('change', () => updateChart(vm.entries));
chartReplayButton.addEventListener('click', () => {
  if (chartRecords.length > 0) animateChart();
});

chartCanvas.addEventListener('mousemove', event => {
  if (chartFrameId !== null || chartRecords.length === 0) return; // під час малювання підказок немає

  // Переводимо координати миші в координати полотна (полотно може бути масштабоване CSS).
  const rect = chartCanvas.getBoundingClientRect();
  const scale = chartCanvas.width / rect.width;
  const mouseX = (event.clientX - rect.left) * scale;
  const mouseY = (event.clientY - rect.top) * scale;

  let nearest = -1;
  chartRecords.forEach((record, index) => {
    const point = chartPoint(record, index, chartRecords.length);
    if (Math.hypot(point.x - mouseX, point.y - mouseY) <= 16) nearest = index;
  });

  if (nearest !== chartHoverIndex) {
    chartHoverIndex = nearest;
    chartCanvas.style.cursor = nearest >= 0 ? 'pointer' : 'default';
    drawChartFrame(1);
  }
});

chartCanvas.addEventListener('mouseleave', () => {
  if (chartHoverIndex !== -1) {
    chartHoverIndex = -1;
    drawChartFrame(1);
  }
});

// ===== Практикум 11, етап 2: IndexedDB =====

// Схема: база MoodDB (версія 1), одне сховище moodEntries, keyPath 'id' з автоінкрементом.
const DB_NAME = 'MoodDB';
const DB_VERSION = 1;
const STORE_NAME = 'moodEntries';

// Ключ у localStorage, під яким лежали записи на етапі 1 (джерело для міграції), і прапорець міграції.
const STORAGE_KEY = 'moodEntries';
const MIGRATED_KEY = 'migrated';

// Читає масив із localStorage (використовується лише для одноразової міграції).
// Якщо даних немає або рядок пошкоджений — повертає порожній масив.
function loadFromLocalStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (error) {
    console.error('Пошкоджені дані в localStorage:', error);
    return [];
  }
}

// Відкриває базу даних і повертає Promise з об'єктом db.
// onupgradeneeded спрацьовує лише при створенні бази (або підвищенні версії) — тут створюємо сховище.
function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = event => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id', autoIncrement: true });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Створення/оновлення: put() додає запис або замінює наявний з тим самим id.
// Для нового запису без id браузер сам видає наступний номер (autoIncrement) — повертаємо його.
async function addItem(item) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const request = tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = () => reject(tx.error);
  });
}

// Читання: повертає всю історію записів масивом.
async function getAllItems() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const request = tx.objectStore(STORE_NAME).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// Оновлення наявного запису (той самий id — без дубліката).
const updateItem = addItem;

// Видалення запису за id.
async function deleteItem(id) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Початкові записи для першого запуску (без id: їх видасть autoIncrement).
function defaultEntries() {
  return [
    { date: '2026-09-09', mood: 3, note: 'Повільний старт тижня, мало енергії.' },
    { date: '2026-09-10', mood: 4, note: 'Гарна погода й вдалі пари.' },
    { date: '2026-09-11', mood: 2, note: 'Багато завдань, відчувалася втома.' },
    { date: '2026-09-12', mood: 4, note: 'Закрила лабораторну, стало легше.' },
    { date: '2026-09-13', mood: 5, note: 'Зустрілася з друзями, гарно провела вихідний.' },
    { date: '2026-09-14', mood: 3, note: 'Звичайний робочий день, без особливих подій.' },
    { date: '2026-09-15', mood: 4, note: 'День пройшов продуктивно, встигла все заплановане.' }
  ];
}

// Одноразова міграція: якщо сховище порожнє, а в localStorage лежать записи з етапу 1 —
// переносимо їх в IndexedDB і ставимо прапорець migrated, щоб не повторювати перенесення.
async function migrateFromLocalStorage() {
  if (localStorage.getItem(MIGRATED_KEY) === 'true') return;
  const existing = await getAllItems();
  const legacy = loadFromLocalStorage();
  if (existing.length === 0 && legacy.length > 0) {
    for (const item of legacy) {
      await addItem(item);
    }
    console.log(`Міграція: перенесено записів із localStorage — ${legacy.length}`);
  }
  localStorage.setItem(MIGRATED_KEY, 'true');
}

// Кореневий застосунок Vue (контейнер #mood-history, шаблон із v-for — в index.html).
// Джерело даних тепер IndexedDB: список читаємо через getAllItems() і оновлюємо після кожної операції.
const app = Vue.createApp({
  components: { MoodEntry },
  data() {
    return { entries: [], storageError: '' };
  },
  computed: {
    // Найновіші записи першими; копія масиву, щоб не змінювати порядок у стані.
    sortedEntries() {
      return [...this.entries].sort((a, b) => b.date.localeCompare(a.date));
    }
  },
  watch: {
    // Блок «Статистика» оновлюється щоразу, коли змінюється масив записів.
    entries: {
      handler(records) {
        updateSummary(records);
        updateChart(records); // нові дані → графік малюється заново
      },
      deep: true,
      immediate: true
    },
    storageError(message) {
      storageStatus.textContent = message;
    }
  },
  methods: {
    // Початкове завантаження: міграція (за потреби), заповнення порожньої бази, читання історії.
    // Якщо IndexedDB недоступна, показуємо повідомлення і працюємо лише в пам'яті.
    async init() {
      try {
        await migrateFromLocalStorage();
        let items = await getAllItems();
        if (items.length === 0) {
          for (const item of defaultEntries()) {
            await addItem(item);
          }
          items = await getAllItems();
        }
        this.entries = items;
      } catch (error) {
        console.error('IndexedDB недоступна:', error);
        this.storageError = 'Не вдалося відкрити сховище браузера: записи не збережуться після перезавантаження сторінки.';
        this.entries = defaultEntries().map((item, index) => ({ id: index + 1, ...item }));
      }
    },

    // Додає запис у IndexedDB і перечитує список із бази.
    async addEntry(entry) {
      if (this.storageError) {
        // Запасний варіант без бази: запис живе лише в пам'яті.
        const nextId = this.entries.reduce((max, e) => Math.max(max, e.id), 0) + 1;
        this.entries.push({ id: nextId, ...entry });
        return;
      }
      try {
        await addItem(entry);
        this.entries = await getAllItems();
      } catch (error) {
        console.error('Не вдалося зберегти запис:', error);
        this.storageError = 'Не вдалося зберегти запис у сховище браузера.';
      }
    }
  }
});

const vm = app.mount('#mood-history');

// Власна перевірка настрою на кожну зміну поля: значення має бути цілим числом від 1 до 5.
// Повідомлення показуємо і через setCustomValidity (його бачить браузер при сабміті),
// і текстом під полем. Порожнє поле лишаємо стандартному required.
function validateMood() {
  const raw = moodInput.value;
  const value = Number(raw);
  const isOutOfRange = raw !== '' && (!Number.isInteger(value) || value < 1 || value > 5);

  if (isOutOfRange) {
    const message = 'Настрій має бути цілим числом від 1 до 5';
    moodInput.setCustomValidity(message);
    moodError.textContent = message;
    moodInput.classList.add('is-invalid');
  } else {
    moodInput.setCustomValidity('');
    moodError.textContent = '';
    moodInput.classList.remove('is-invalid');
  }
}

moodInput.addEventListener('input', validateMood);

// Лічильник символів нотатки: оновлюється на кожне натискання клавіші (подія input).
function updateNoteCounter() {
  const left = noteInput.maxLength - noteInput.value.length;
  noteCounter.textContent = `Залишилось символів: ${left}`;
}

noteInput.addEventListener('input', updateNoteCounter);

// Надсилання форми: скасовуємо перезавантаження, зчитуємо поля, передаємо запис застосунку Vue
// (він сам перемальовує список і статистику), очищаємо форму. Порожні/хибні поля до цього місця
// не доходять — їх зупиняють required, min/max і власна перевірка настрою.
form.addEventListener('submit', async event => {
  event.preventDefault();

  const newEntry = {
    date: dateInput.value,
    mood: Number(moodInput.value),
    note: noteInput.value.trim()
  };

  // Зберігаємо запис в IndexedDB і перечитуємо список: Vue сам оновить картки й статистику.
  await vm.addEntry(newEntry);

  form.reset();
  validateMood();
  updateNoteCounter();
  console.log('Додано запис:', newEntry);
});


// ===== Практикум 9: клієнт для API =====

// API: JSONPlaceholder (мок-дані, без ключа) — https://jsonplaceholder.typicode.com
// Коментарі до допису №1 трактуємо як записи настрою: name — заголовок, body — нотатка, email — автор.
const API_URL = 'https://jsonplaceholder.typicode.com/comments?postId=1';
const API_ERROR_MESSAGE = 'Записи тимчасово недоступні';

// Показує або ховає стан завантаження: текст «Завантаження…» і заблокована кнопка «Оновити».
function showLoading(isLoading) {
  refreshButton.disabled = isLoading;
  if (isLoading) {
    remoteStatus.textContent = 'Завантаження…';
    remoteStatus.classList.remove('is-error');
  }
}

// Виводить зрозуміле користувачу повідомлення про помилку й очищає список.
function showError(message) {
  remoteContainer.innerHTML = '';
  remoteStatus.textContent = message;
  remoteStatus.classList.add('is-error');
}

// Завантажує записи з API (JSONPlaceholder, /comments?postId=1) і виводить їх тією ж функцією renderCards.
// Мережевий збій (reject від fetch) і HTTP-помилка (response.ok === false) обробляються в одному catch.
async function loadRemoteEntries() {
  showLoading(true);
  try {
    const response = await fetch(API_URL);
    if (!response.ok) {
      throw new Error(`Сервер відповів кодом ${response.status}`);
    }
    const data = await response.json();
    console.log('Відповідь API:', data);

    // Зіставляємо поля API з полями картки: name → title, body → text, email → meta.
    const items = data.map(comment => ({
      label: 'Запис із сервера',
      title: comment.name,
      text: comment.body,
      meta: `Автор: ${comment.email}`
    }));

    renderCards(remoteContainer, items);
    remoteStatus.textContent = items.length > 0
      ? `Завантажено записів: ${items.length}`
      : 'Записів поки немає';
  } catch (error) {
    showError(API_ERROR_MESSAGE);
    console.error('Помилка завантаження записів:', error);
  } finally {
    refreshButton.disabled = false;
  }
}

refreshButton.addEventListener('click', loadRemoteEntries);
loadRemoteEntries();

// Контрольний вивід у консоль (як у практикумі 6) — після завантаження записів із бази.
vm.init().then(() => {
  if (vm.entries.length === 0) return;
  const average = averageMood(vm.entries);
  console.log(`Середній настрій за ${vm.entries.length} днів: ${average.toFixed(2)}`);
  if (average >= 3) {
    console.log('Підсумок: гарний тиждень');
  } else {
    console.log('Підсумок: важкий тиждень');
  }
});