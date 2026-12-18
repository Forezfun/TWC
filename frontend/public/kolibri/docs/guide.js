import { createTextSearch } from '../shared/text-search.mjs';

const groups = [
  {
    label: 'Сценарии',
    topics: [
      ['specialists.html', 'Как добавить сценарий', 'создать черновик редактор шаг озвучка добавить тему кому показать голос Алина GPTunneL ElevenLabs MP3'],
      ['scenario-editing.html', 'Как поменять шаги', 'сценарий схема связей удалить переставить отменить повторить ошибка проверка порядок шагов исправить'],
      ['publish.html', 'Как выложить сценарий', 'проверить опубликовать сохранить предпросмотр скрыть публикация сценарий удалить посмотреть на сайте'],
    ],
  },
  {
    label: 'Пиктограммы',
    topics: [
      ['pictograms.html', 'Как загрузить картинки', 'загрузить пиктограммы библиотека импорт набор изображение json промпт ии подборка'],
      ['pictogram-search.html', 'Как найти картинку', 'библиотека пиктограмм поиск модель точный контекстный категории arasaac'],
    ],
  },
  {
    label: 'Заявки',
    topics: [
      ['requests.html', 'Что делать с заявкой', 'заявки обратный звонок клиент консультация специалист встреча время статус история вернуть отменить завершить удалить удаление API'],
      ['requests-list.html', 'Как скачать заявки', 'найти выгрузить фильтр статусы специалист записи ко мне csv ics календарь'],
    ],
  },
  {
    label: 'Настройки сайта',
    topics: [
      ['settings.html', 'Что можно поменять', 'роли скрыть удалить кнопки оформление карточек цвет карточки hex значок по умолчанию визуальная помощь консультация пожертвования волонтёр'],
    ],
  },
  {
    label: 'Сотрудники',
    topics: [
      ['staff.html', 'Как дать доступ сотруднику', 'учётная запись пароль добавить отключить включить архив восстановить'],
    ],
  },
  {
    label: 'API',
    topics: [
      ['api-keys.html', 'Как создать ключ', 'создать отозвать ключ педагога базового доступа черновиков администратора ограниченный автоматизация'],
    ],
  },
  {
    label: 'Для ИИ-помощника',
    topics: [
      ['index.html', 'Как сделать сценарий с ChatGPT', 'скачать контекст промпт черновик'],
    ],
  },
];

const page = location.pathname.split('/').pop() || 'index.html';
const menu = document.getElementById('guide-menu');
const steps = [...document.querySelectorAll('main h2[id]')];
const mobile = window.matchMedia('(max-width: 760px)');

menu.innerHTML = `
  <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="menu-body">Темы и шаги</button>
  <div class="menu-body" id="menu-body">
    <div class="search-header">
      <label class="search-label" for="guide-search">Поиск по темам</label>
      <div class="search-box">
        <input id="guide-search" type="search" maxlength="80" placeholder="Например, цвет карточки" autocomplete="off">
      </div>
    </div>
    <div class="topic-groups"></div>
    <p class="search-empty" role="status" hidden>Темы не найдены.</p>
  </div>
`;

const toggle = menu.querySelector('.menu-toggle');
toggle.addEventListener('click', () => {
  toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') === 'false'));
});

const groupList = menu.querySelector('.topic-groups');
const sections = groups.map(({ label, topics }) => {
  const section = document.createElement('div');
  section.className = 'topic-group';
  const heading = document.createElement('h2');
  heading.className = 'section-label';
  heading.textContent = label;
  const list = document.createElement('ul');
  section.append(heading, list);
  groupList.append(section);

  const items = topics.map(([href, name, keywords]) => {
    const item = document.createElement('li');
    const link = document.createElement('a');
    link.className = 'topic-link';
    link.href = href;
    link.textContent = name;
    item.append(link);
    if (href === page) {
      link.setAttribute('aria-current', 'page');
      const stepList = document.createElement('ul');
      stepList.className = 'step-links';
      stepList.setAttribute('aria-label', 'Шаги этой инструкции');
      for (const step of steps) {
        const row = document.createElement('li');
        const stepLink = document.createElement('a');
        stepLink.href = '#' + step.id;
        stepLink.textContent = step.textContent;
        stepLink.addEventListener('click', () => {
          if (mobile.matches) toggle.setAttribute('aria-expanded', 'false');
          step.tabIndex = -1;
          step.focus({ preventScroll: true });
        });
        row.append(stepLink);
        stepList.append(row);
      }
      item.append(stepList);
    }
    list.append(item);
    return { item, title: name, aliases: [label, keywords] };
  });
  return { section, items };
});

function markCurrentStep() {
  for (const link of menu.querySelectorAll('.step-links a')) {
    if (link.hash === location.hash) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  }
}
markCurrentStep();
window.addEventListener('hashchange', markCurrentStep);

const search = document.getElementById('guide-search');
const empty = menu.querySelector('.search-empty');
const searchTopics = createTextSearch(sections.flatMap(({ items }) => items), (topic) => topic);

function filterTopics() {
  const order = new Map(searchTopics(search.value).map((topic, index) => [topic, index]));
  const sectionOrder = new Map();
  for (const { section, items } of sections) {
    const matches = items.filter((topic) => order.has(topic));
    for (const topic of items) topic.item.hidden = !order.has(topic);
    section.hidden = matches.length === 0;
    for (const topic of matches.sort((a, b) => order.get(a) - order.get(b))) {
      section.querySelector('ul').append(topic.item);
    }
    if (matches.length) sectionOrder.set(section, order.get(matches[0]));
  }
  for (const [section] of [...sectionOrder].sort((a, b) => a[1] - b[1])) {
    groupList.append(section);
  }
  empty.hidden = order.size > 0;
}
search.addEventListener('input', () => {
  filterTopics();
  groupList.scrollTop = 0;
});
window.addEventListener('pageshow', () => {
  filterTopics();
  if (mobile.matches || search.value) return;
  const activeTopic = groupList.querySelector('[aria-current="page"]')?.parentElement;
  if (!activeTopic) return;
  const overflow = activeTopic.getBoundingClientRect().bottom - groupList.getBoundingClientRect().bottom;
  if (overflow > 0) groupList.scrollTop += overflow + 8;
});
search.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    menu.querySelector('.topic-group:not([hidden]) li:not([hidden]) > .topic-link')?.focus();
  }
});

const copy = document.getElementById('copy-prompt');
if (copy) {
  const prompt = document.getElementById('prompt');
  const status = document.getElementById('copy-status');
  copy.hidden = false;
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(prompt.textContent);
      status.textContent = 'Промпт скопирован.';
    } catch {
      const range = document.createRange();
      range.selectNodeContents(prompt);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = 'Текст выделен. Скопируйте его с клавиатуры.';
    }
  });
}
