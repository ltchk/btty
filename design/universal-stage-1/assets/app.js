'use strict';

const params = new URLSearchParams(location.search);
const requestedState = params.get('state');
let scenario = Object.hasOwn(scenarios, requestedState) ? requestedState : 'filled';
const role = params.get('role') || 'ADMIN';
const canWrite = ['ADMIN', 'SUPERADMIN'].includes(role);
let theme = params.get('theme') === 'dark' ? 'dark' : 'light';

const navigation = [
  ['Главная', 'home', '/btty'],
  ['Контент', 'cases', '/btty/cases'],
  ['Согласование', 'review', '/btty/review'],
  ['Календарь', 'calendar', '/btty/calendar'],
  ['Медиатека', 'media', '/btty/media'],
  ['Каналы', 'channels', '/btty/channels'],
  ['Настройки', 'settings', '/btty/settings'],
];

function readStorage(key, fallback, storage = 'localStorage') {
  try {
    return JSON.parse(window[storage].getItem(key)) || fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value, storage = 'localStorage') {
  try {
    window[storage].setItem(key, JSON.stringify(value));
  } catch {
    // The preview remains usable when iframe storage is unavailable.
  }
}

const layoutKey = 'btty-preview.layout.v1';
const initialLayout = readStorage(layoutKey, {});
const layout = {
  projectsExpanded: initialLayout.projectsExpanded === true,
  menuCompact: initialLayout.menuCompact === true,
};
const scenarioKey = () => 'btty-preview.universal-stage1.organizations.v1.' + scenario;
const blankWorkspaceState = () => ({
  activeOrganizationId: null, createdOrganizations: [], addedArticles: {}, removedChannels: {},
});
let workspaceState = readStorage(scenarioKey(), blankWorkspaceState());
let openDrawer = null;
let drawerTrigger = null;
let dialogTrigger = null;
const smallScreen = matchMedia('(max-width: 720px)');
const root = document.querySelector('#root');

function organizations() {
  return [...demoOrganizations(scenario), ...workspaceState.createdOrganizations].map(organization => ({
    ...organization,
    channels: organization.channels.filter(platform => !workspaceState.removedChannels?.[organization.id]?.includes(platform)),
    articles: [...(workspaceState.addedArticles[organization.id] || []), ...organization.articles],
  }));
}

function activeOrganization(list = organizations()) {
  return list.find(item => item.id === workspaceState.activeOrganizationId) || list[0];
}

function saveWorkspace() {
  writeStorage(scenarioKey(), workspaceState);
}

const escapeText = text => String(text).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[char]);

function icon(name) {
  const shape = referenceIcons[name];
  return `<svg viewBox="${shape.viewBox}" width="21" height="21" fill="${shape.fill}" aria-hidden="true">${shape.body}</svg>`;
}

function route(path, label, { classes = '', title = label, note = '' } = {}) {
  const safePath = escapeText(path);
  return `<a href="#${safePath}" class="${classes}" data-route="${safePath}"
    data-title="${escapeText(title)}" data-note="${escapeText(note)}">${label}</a>`;
}

function iconButton(action, glyph, label, options = '') {
  return `<button type="button" class="b-shell-icon b-project-icon" data-action="${action}"
    aria-label="${label}" title="${label}" ${options}>${icon(glyph)}</button>`;
}

const projectButton = label => `<button type="button" class="b-a-button primary" data-action="create-project">${label}</button>`;
const materialFormats = {
  wordpress: { label: 'Статья для WordPress', dialogTitle: 'Создать статью для WordPress' },
  post: { label: 'Пост', glyph: 'doc', dialogTitle: 'Создать пост' },
  story: { label: 'История', glyph: 'history', dialogTitle: 'Создать историю' },
  shortVideo: { label: 'Reels/Shorts/Clips', glyph: 'video', dialogTitle: 'Создать Reels/Shorts/Clips' },
};

function renderCreateMaterial() {
  return `<div class="b-create-split" role="group" aria-label="Создать материал">
    <button type="button" class="b-a-button primary b-create-main" data-action="create-material" data-format="wordpress"
      aria-label="Создать статью для WordPress">Создать</button>
    <details class="b-material-menu b-create-menu">
      <summary class="b-a-button primary b-create-arrow" aria-label="Другие форматы материалов">${icon('down')}</summary>
      <div class="b-material-popup">
        ${['post', 'story', 'shortVideo'].map(format => {
          const { label, glyph } = materialFormats[format];
          return `<button type="button" data-action="create-material" data-format="${format}">${icon(glyph)}${label}</button>`;
        }).join('')}
      </div>
    </details>
  </div>`;
}

function renderProjectPanel(list, current) {
  const toggleLabel = layout.projectsExpanded ? 'Свернуть панель проектов' : 'Развернуть панель проектов';
  return `<aside class="b-project-rail" id="project-panel" aria-label="Проекты">
    <div class="b-project-panel-head">
      <a class="b-shell-brand" href="#btty-content" aria-label="Бэтти — главная"><span>${icon('leaf')}</span><b>бэтти</b></a>
      ${iconButton('close-drawer', 'close', 'Закрыть проекты', 'data-mobile-close')}
    </div>
    <nav class="b-project-list" id="project-list" aria-label="Выбор проекта">
      ${list.map(organization => `<button type="button" class="b-project-choice"
        data-organization="${escapeText(organization.id)}" aria-label="${escapeText(organization.name)}"
        title="${escapeText(organization.name)}" aria-pressed="${organization.id === current?.id}">
        <span class="b-project-avatar" aria-hidden="true">${escapeText(organization.initials)}</span>
        <span class="b-project-name">${escapeText(organization.name)}</span>
      </button>`).join('')}
      ${canWrite ? `<button type="button" class="b-project-choice" data-action="create-project"
        aria-label="Создать проект" title="Создать проект">
        <span class="b-project-avatar b-project-add">${icon('plus')}</span><span class="b-project-name">Создать проект</span>
      </button>` : ''}
    </nav>
    <div class="b-panel-controls">
      ${iconButton('toggle-projects', layout.projectsExpanded ? 'arrow' : 'chevron', toggleLabel,
        `aria-controls="project-list" aria-expanded="${layout.projectsExpanded}"`)}
    </div>
  </aside>`;
}

function renderNavigation(mobile = false) {
  const items = mobile ? navigation.slice(0, 4) : navigation;
  return `<nav class="${mobile ? 'b-shell-bottom' : 'b-shell-nav'}" aria-label="${mobile ? 'Мобильная навигация' : 'Основная навигация'}">
    ${items.map(([name, glyph, path]) => `<a href="#${path}" title="${name}" aria-label="${name}" data-route="${path}" data-title="${name}"
      ${path === '/btty' ? 'aria-current="page"' : ''}>${icon(glyph)}<span>${name}</span></a>`).join('')}
  </nav>`;
}

function renderMainPanel(current) {
  const toggleLabel = layout.menuCompact ? 'Развернуть основное меню' : 'Свернуть основное меню';
  return `<aside class="b-shell-sidebar" id="main-panel" aria-label="Меню Бэтти">
    <div class="b-main-panel-head">
      <span class="b-main-project" title="${escapeText(current.name)}">${escapeText(current.name)}</span>
      ${iconButton('close-drawer', 'close', 'Закрыть меню', 'data-mobile-close')}
    </div>
    <div class="b-main-navigation">
      ${renderNavigation()}
      <details class="b-shell-native">
        <summary aria-label="Функции Postiz" title="Функции Postiz">${icon('more')}<span>Функции Postiz</span></summary>
        <nav aria-label="Функции Postiz">
          ${route('/launches', 'Календарь Postiz')}
          ${route('/media', 'Медиатека Postiz')}
          ${route('/settings', 'Настройки Postiz')}
        </nav>
      </details>
    </div>
    <p class="b-shell-safety">Реальные отправки выключены</p>
    <div class="b-panel-controls">
      ${iconButton('toggle-menu', layout.menuCompact ? 'chevron' : 'arrow', toggleLabel,
        `aria-controls="main-panel" aria-expanded="${!layout.menuCompact}"`)}
    </div>
  </aside>`;
}

function themeControl() {
  return iconButton('theme', theme === 'dark' ? 'sun' : 'moon',
    theme === 'dark' ? 'Включить светлую тему' : 'Включить тёмную тему');
}

function renderShell() {
  const list = organizations();
  const current = activeOrganization(list);
  return `<div class="btty b-pmp b-shell-root b-home-shell b-project-shell">
    <a class="skip-link" href="#btty-content">Перейти к содержимому</a>
    <div class="b-shell${current ? '' : ' no-organization'}"
      data-projects-expanded="${layout.projectsExpanded}" data-menu-compact="${layout.menuCompact}">
      <div class="b-home-scrim" data-action="close-drawer" hidden></div>
      ${renderProjectPanel(list, current)}
      ${current ? renderMainPanel(current) : ''}
      <div class="b-shell-workarea">
        <header class="b-shell-topbar">
          <div class="b-mobile-workspace">
            ${current ? iconButton('open-menu', 'menu', 'Открыть меню', 'aria-controls="main-panel" aria-expanded="false"') : ''}
            <span class="b-mobile-brand">бэтти</span>
            <button type="button" class="b-a-button b-mobile-projects" data-action="open-projects"
              aria-controls="project-panel" aria-expanded="false" aria-label="Открыть проекты">
              ${current ? `<span aria-hidden="true">${escapeText(current.initials)}</span>` : 'Проекты'}${icon('down')}
            </button>
          </div>
          <div class="b-home-tools">${themeControl()}${iconButton('notifications', 'bell', 'Уведомления')}</div>
        </header>
        <main class="b-shell-content b-home-content" id="btty-content" tabindex="-1">${renderHome(current)}</main>
      </div>
      ${current ? renderNavigation(true) : ''}
    </div>
    <dialog class="b-home-dialog" id="transition" aria-labelledby="dialog-title">
      <header><h2 id="dialog-title"></h2><button class="b-a-button" type="button" data-action="close-dialog">Закрыть</button></header>
      <div id="dialog-body"></div>
    </dialog>
  </div>`;
}

const updatedAtFormat = new Intl.DateTimeFormat('ru-RU', {
  timeZone: 'Europe/Moscow', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
});

function dateLabel(article) {
  return `<time datetime="${article.date}">${updatedAtFormat.format(new Date(article.date))}</time>`;
}

function platformIcons(ids) {
  return `<ul class="b-material-platforms" aria-label="Площадки">${[...new Set(ids)].map(id => `<li>
    <img src="assets/platforms/${id}.png" width="21" height="21" alt="${platforms[id]}" title="${platforms[id]}">
  </li>`).join('')}</ul>`;
}

function renderTask(count, label, glyph, path, note, problem = false) {
  if (!count) return '';
  return route(path, `${icon(glyph)}<span class="task-label">${label}</span><span class="task-count">${count}</span>`,
    { classes: problem ? 'b-home-task problem' : 'b-home-task', title: label, note });
}

function renderSummary(counts) {
  return `<details class="b-home-summary b-home-summary-card">
    <summary>Расписание и результаты ${icon('down')}</summary>
    <div class="b-home-results">
      ${route('/btty/calendar', `<span>Запланировано · тест</span><strong>${counts.scheduled}</strong>`,
        { title: 'Тестовое расписание' })}
      ${route('/btty/cases?filter=published', `<span>Ручные отметки</span><strong>${counts.manual}</strong>`,
        { title: 'Ручные отметки', note: 'Откроется общий список объектов с результатами.' })}
      ${route('/btty/cases?filter=published', `<span>Тестовые отправки</span><strong>${counts.testSent}</strong>`,
        { title: 'Тестовые отправки', note: 'Откроется общий список объектов с результатами. Тестовые отправки не публикуют материалы.' })}
    </div>
  </details>`;
}

const materialStatusIcons = { unknown: 'info', failed: 'close', review: 'review', stale: 'history' };

function renderAttention(counts) {
  if (!counts.failed && !counts.unknown && !counts.stale) return '';
  return `<section class="b-home-card b-home-attention" aria-labelledby="attention-title">
    <h2 id="attention-title">Требуют внимания</h2>
    ${renderTask(counts.unknown, attentionStates.unknown, materialStatusIcons.unknown, '/btty/cases?filter=errors',
      'Откройте результаты публикаций и сверьте итог на площадке перед повторной отправкой.', true)}
    ${counts.unknown ? '<p class="b-home-warning">Сверьте итог на площадке перед повторной отправкой.</p>' : ''}
    ${renderTask(counts.failed, 'Ошибки отправки', materialStatusIcons.failed, '/btty/cases?filter=errors',
      'Откройте результаты публикаций, чтобы узнать причину ошибки.', true)}
    ${renderTask(counts.stale, 'Требуют актуализации', materialStatusIcons.stale, '/btty/cases?filter=attention',
      'Откроется общий список объектов с замечаниями. В нём также есть материалы на доработке и проблемы отправки.')}
  </section>`;
}

function renderStatusIcon(status) {
  const name = attentionStates[status];
  return `<span class="b-material-indicator" data-status="${status}" tabindex="0" role="img" aria-label="${name}">
    ${icon(materialStatusIcons[status])}<span class="b-material-tooltip" aria-hidden="true">${name}</span>
  </span>`;
}

function renderMaterialPhotos(photos = []) {
  const previewLimit = 3;
  const remaining = photos.length - previewLimit;
  const previews = photos.slice(0, previewLimit).map(({ file, alt }, index) => {
    const showCount = remaining > 0 && index === previewLimit - 1;
    return `<div class="b-material-thumb">
      <img src="assets/thumbnails/${escapeText(file)}" alt="${escapeText(alt)}">
      ${showCount ? `<span class="b-material-photo-count" title="Всего ${photos.length} фото"><span aria-hidden="true">+${remaining}</span><span class="sr-only">Ещё ${remaining} фото из ${photos.length}</span></span>` : ''}
    </div>`;
  });
  if (!previews.length) {
    previews.push(`<div class="b-material-thumb b-material-placeholder" role="img" aria-label="Нет фотографии">${icon('media')}</div>`);
  }
  return `<div class="b-material-photos">${previews.join('')}</div>`;
}

function renderMaterial(article) {
  const path = (article.materialType === 'SOCIAL' ? '/btty/content/' : '/btty/cases/') + article.id;
  const format = article.format ?? 'wordpress';
  const isArticle = format === 'wordpress';
  const editorPath = path + (isArticle ? '?tab=article' : '');
  const statuses = statusesOf(article);
  const notices = statusPriority.filter(key => statuses.includes(key));
  const hasUnknown = statuses.includes('unknown');
  const needsDeliveryCheck = hasUnknown || statuses.includes('failed');
  const destinationIds = article.publications.map(publication => publication.platform);
  if (isArticle) destinationIds.unshift('wordpress');
  const contentLink = { title: article.title, note: isArticle ? '' : `Откроется самостоятельный черновик формата «${materialFormats[format].label}».` };

  return `<article class="b-material-card">
    <header class="b-material-card-head">
      ${dateLabel(article)}
      <details class="b-material-menu">
        <summary class="b-shell-icon b-project-icon" aria-label="Действия с материалом: ${escapeText(article.title)}" title="Действия с материалом">${icon('more')}</summary>
        <div class="b-material-popup">
          ${route(editorPath, isArticle ? 'Открыть статью' : 'Открыть материал', { note: contentLink.note })}
          ${isArticle ? route(path, 'Открыть карточку объекта') : ''}
          ${article.publications.length ? route(path + '?tab=publications', 'Публикации по площадкам') : ''}
          ${needsDeliveryCheck
            ? route(path, 'Проверить отправку', { note: hasUnknown
              ? 'Сверьте итог на площадке перед повторной отправкой.'
              : 'Откройте результаты публикаций, чтобы узнать причину ошибки.' })
            : ''}
        </div>
      </details>
    </header>
    <h3 title="${escapeText(article.title)}">${route(editorPath, escapeText(article.title), contentLink)}</h3>
    <p class="b-material-excerpt">${escapeText(article.excerpt || '')}</p>
    ${renderMaterialPhotos(article.photos)}
    <footer class="b-material-card-footer">
      ${platformIcons(destinationIds)}
      <div class="b-material-statuses">${notices.map(renderStatusIcon).join('')}</div>
    </footer>
  </article>`;
}

function renderMaterialSection({ headingId, title, articles, emptyText, action }) {
  return `<section class="b-home-materials" aria-labelledby="${headingId}">
    <div class="b-home-sectionhead">
      <h2 id="${headingId}">${title}</h2>
      ${action}
    </div>
    ${articles.length
      ? `<div class="b-material-grid">${articles.map(renderMaterial).join('')}</div>`
      : `<p class="b-home-section-empty">${emptyText}</p>`}
  </section>`;
}

function renderMaterials(articles) {
  const drafts = [];
  const inReview = [];
  for (const article of articles) {
    const section = statusesOf(article).includes('review') ? inReview : drafts;
    section.push(article);
  }
  return `<div class="b-home-materials-column">
    ${renderMaterialSection({
      headingId: 'drafts-title', title: 'Черновики', articles: drafts, emptyText: 'Черновиков пока нет.',
      action: route('/btty/cases', 'Весь контент', { classes: 'b-a-textlink' }),
    })}
    ${renderMaterialSection({
      headingId: 'review-title', title: 'На согласовании', articles: inReview, emptyText: 'Нет материалов на согласовании.',
      action: inReview.length ? route('/btty/review', 'Открыть список', { classes: 'b-a-textlink' }) : '',
    })}
    <div class="b-home-meta">
      ${route('/btty/cases', `Материалов: ${articles.length}`)}
      ${route('/btty/cases?filter=draft', `Черновиков: ${drafts.length}`,
        { note: 'Ссылка ведёт в объекты, где есть хотя бы один черновик.' })}
    </div>
  </div>`;
}

function channelName(organization, platform) {
  return platform === 'vk' ? organization.name + ' · сообщество' : organization.name;
}

function renderChannel(organization, platform) {
  const name = channelName(organization, platform);
  const channelTitle = escapeText(name);
  return `<li class="b-account-row">
    <span class="b-channel-avatar" aria-hidden="true">
      ${escapeText(organization.initials)}
      <img class="b-channel-badge" src="assets/platforms/${platform}.png" width="17" height="17" alt="">
    </span>
    <div class="b-account-name" title="${channelTitle}">
      ${channelTitle}<span class="sr-only">, ${platforms[platform]}</span>
    </div>
    <details class="b-material-menu b-channel-menu">
      <summary class="b-shell-icon b-project-icon" aria-label="Действия с каналом ${channelTitle}, ${platforms[platform]}" title="Действия с каналом">${icon('more')}</summary>
      <div class="b-material-popup">
        ${route('/btty/channels', icon('settings') + 'Настройки', {
          title: 'Настройки', note: 'Настройки канала «' + name + '» находятся в разделе «Каналы».',
        })}
        ${canWrite ? route('/btty/channels', icon('redo') + 'Переподключить', {
          title: 'Переподключить', note: 'Повторное подключение канала «' + name + '» начинается в разделе «Каналы».',
        }) : ''}
        ${canWrite ? `<button type="button" data-action="confirm-remove-channel" data-platform="${platform}">${icon('close')}Удалить</button>` : ''}
      </div>
    </details>
  </li>`;
}

function renderEmptyCard({ headingId, title, glyph, description, action, classes = '' }) {
  return `<section class="b-home-card b-empty-card ${classes}" aria-labelledby="${headingId}">
    <div class="b-empty-card-body">
      ${icon(glyph)}
      <h2 id="${headingId}">${title}</h2>
      <p>${description}</p>
    </div>
    ${action ? `<div class="b-home-card-actions">${action}</div>` : ''}
  </section>`;
}

function renderChannels(organization, { centerEmpty = false } = {}) {
  const action = canWrite
    ? route('/btty/channels', 'Подключить аккаунт', { classes: 'b-a-button', note: 'Выбор площадки и подключение находятся в разделе «Каналы».' })
    : route('/btty/channels', 'Открыть каналы', { classes: 'b-a-textlink' });
  if (centerEmpty && !organization.channels.length) {
    return renderEmptyCard({
      headingId: 'channels-title', title: 'Каналы', glyph: 'channels',
      description: 'Подключённых каналов пока нет.', action, classes: 'b-channel-card',
    });
  }
  return `<section class="b-home-card b-channel-card" aria-labelledby="channels-title">
    <h2 id="channels-title">Каналы</h2>
    ${organization.channels.length
      ? `<ul class="b-account-list">${organization.channels.map(platform => renderChannel(organization, platform)).join('')}</ul>`
      : '<p class="b-account-empty">Подключённых каналов пока нет.</p>'}
    <div class="b-home-card-actions">${action}</div>
  </section>`;
}

function renderEmpty(current) {
  if (!current) {
    return `<section class="b-home-card b-home-empty">
      ${icon('cases')}
      <h2>Создайте первый проект</h2>
      <p>${canWrite ? 'В проекте будут храниться статьи, их версии и каналы.' : 'Доступные проекты появятся здесь после приглашения.'}</p>
      ${canWrite ? projectButton('Создать проект') : ''}
    </section>`;
  }
  return `<div class="b-empty-layout">
    ${renderEmptyCard({
      headingId: 'empty-materials-title', title: 'Материалов пока нет', glyph: 'doc',
      description: canWrite ? 'Создайте статью или самостоятельную публикацию для площадок.' : 'Здесь появятся материалы проекта.',
      action: canWrite ? renderCreateMaterial() : '',
    })}
    ${renderChannels(current, { centerEmpty: true })}
    ${renderSummary(countMaterials(current.articles))}
  </div>`;
}

const homeGreetingPhrases = [
  'Есть идеи для новой статьи?',
  'С чего начнём писать?',
  'Можно вернуться к черновикам.',
  'Начнём с наброска?',
  'Что сегодня в плане публикаций?',
  'Какую тему возьмём в работу?',
  'Есть история, которую стоит рассказать?',
  'Какой заголовок подойдёт?',
  'Что добавим в контент-план?',
  'Поработаем над текстом?',
  'Что хочется опубликовать?',
  'Можно начать с выбора темы.',
  'Запишем идею для статьи?',
  'Начнём с первого абзаца?',
  'Что готово к публикации?',
  'Что стоит обновить?',
  'Какой формат подойдёт для новой идеи?',
  'Подберём фото к материалу?',
  'О чём будет следующая публикация?',
  'Что уточним в черновике?',
  'Какой материал продолжим?',
  'Что войдёт в следующий выпуск?',
  'Какой текст отправим на согласование?',
  'Какие материалы готовим сегодня?',
  'Набросаем план статьи?',
  'Что нового для читателей?',
];

function getHomeGreeting(profile) {
  const key = 'btty-preview.greeting.v1';
  let greeting = readStorage(key, null, 'sessionStorage');
  if (!greeting) {
    const hour = new Date().getHours();
    const salutation = hour >= 5 && hour < 12 ? 'Доброе утро'
      : hour >= 12 && hour < 18 ? 'Добрый день' : 'Добрый вечер';
    const phrase = homeGreetingPhrases[Math.floor(Math.random() * homeGreetingPhrases.length)];
    greeting = { salutation, phrase };
    writeStorage(key, greeting, 'sessionStorage');
  }
  const name = profile?.firstName?.trim();
  return `${greeting.salutation}${name ? `, ${name}` : ''}. ${greeting.phrase}`;
}

const homeGreeting = getHomeGreeting(params.get('profile') === 'unnamed' ? null : demoProfile);

function renderHome(current) {
  const articles = current?.articles || [];
  const isPrimary = current?.id === 'arboculture';
  let content;
  if (isPrimary && scenario === 'loading') {
    content = '<div class="b-home-load" role="status" aria-busy="true">' + icon('history') + 'Загружаем материалы…</div>';
  } else if (isPrimary && scenario === 'load-error') {
    content = `<section class="b-home-card b-home-error" role="alert">
      <h2>Не удалось загрузить главную</h2>
      <p>Данные недоступны.</p><button class="b-a-button" data-action="retry">Повторить загрузку</button>
    </section>`;
  } else if (articles.length) {
    const counts = countMaterials(articles);
    content = `<div class="b-home-columns">
      ${renderMaterials(articles)}
      <div class="b-home-services">
        ${renderChannels(current)}
        ${renderAttention(counts)}
        ${renderSummary(counts)}
      </div>
    </div>`;
  } else {
    content = renderEmpty(current);
  }
  const hasCreate = canWrite && articles.length && !(isPrimary && ['loading', 'load-error'].includes(scenario));
  return `<section class="b-home">
    <header class="b-home-head"><h1>${escapeText(homeGreeting)}</h1>${hasCreate ? renderCreateMaterial() : ''}</header>
    ${content}
  </section>`;
}

function applyTheme() {
  document.body.classList.toggle('dark', theme === 'dark');
  document.documentElement.style.colorScheme = theme;
}

const materialFooterObserver = new ResizeObserver(entries => {
  for (const { target, contentRect } of entries) {
    const channels = target.querySelector('.b-material-platforms');
    target.classList.toggle('is-stacked', channels.getBoundingClientRect().width > contentRect.width / 2);
  }
});

function render() {
  materialFooterObserver.disconnect();
  applyTheme();
  root.innerHTML = renderShell();
  root.querySelectorAll('.b-material-card-footer').forEach(footer => materialFooterObserver.observe(footer));
}

function focusMain() {
  window.scrollTo(0, 0);
  root.querySelector('main').focus({ preventScroll: true });
}

function updateLayout(property, action) {
  layout[property] = !layout[property];
  writeStorage(layoutKey, layout);
  render();
  root.querySelector(`[data-action="${action}"]`)?.focus({ preventScroll: true });
}

function openPanel(panel, trigger) {
  if (!smallScreen.matches) return;
  const drawer = root.querySelector('#' + panel);
  if (!drawer) return;
  openDrawer = drawer;
  drawerTrigger = trigger;
  drawer.classList.add('is-open');
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-modal', 'true');
  trigger.setAttribute('aria-expanded', 'true');
  document.body.classList.add('b-drawer-open');
  root.querySelector('.b-home-scrim').hidden = false;
  for (const element of root.querySelectorAll('.b-shell-workarea, .b-shell-bottom, .skip-link')) element.inert = true;
  drawer.querySelector('[data-mobile-close]').focus();
}

function closePanel(restoreFocus = true) {
  if (!openDrawer) return;
  openDrawer.classList.remove('is-open');
  openDrawer.removeAttribute('role');
  openDrawer.removeAttribute('aria-modal');
  drawerTrigger.setAttribute('aria-expanded', 'false');
  root.querySelector('.b-home-scrim').hidden = true;
  document.body.classList.remove('b-drawer-open');
  for (const element of root.querySelectorAll('.b-shell-workarea, .b-shell-bottom, .skip-link')) element.inert = false;
  if (restoreFocus) drawerTrigger.focus();
  openDrawer = null;
  drawerTrigger = null;
}

function chooseOrganization(id) {
  if (!organizations().some(item => item.id === id)) return;
  closePanel(false);
  workspaceState.activeOrganizationId = id;
  saveWorkspace();
  render();
  focusMain();
}

function closeMaterialMenus(except) {
  for (const menu of root.querySelectorAll('.b-material-menu[open]')) {
    if (menu !== except) menu.open = false;
  }
}

function showDialog(title, body, trigger, focusField = false) {
  dialogTrigger = trigger;
  root.querySelector('#dialog-title').textContent = title;
  root.querySelector('#dialog-body').innerHTML = body;
  const dialog = root.querySelector('#transition');
  dialog.addEventListener('close', () => {
    if (dialogTrigger?.isConnected && dialogTrigger.getClientRects().length) dialogTrigger.focus();
    dialogTrigger = null;
  }, { once: true });
  dialog.showModal();
  dialog.querySelector(focusField ? 'input' : '[data-action="close-dialog"]').focus();
}

function showTransition(link, trigger = link) {
  const { route: path, title, note } = link.dataset;
  showDialog(title || link.textContent.trim(), `
    <p>${escapeText(note || (path.includes('tab=article')
      ? 'Откроется основная статья объекта.'
      : 'Откроется соответствующий раздел Бэтти.'))}</p>
    <code>${escapeText(path)}</code>
    <p class="b-home-notice">Демонстрация перехода в локальном макете.</p>`, trigger);
}

// Demonstration choices reflect inspected provider paths. This static catalog
// has no account permissions and never authorizes delivery.
const previewFormatPlatforms = { post: ['telegram', 'vk', 'instagram'], story: ['instagram'], shortVideo: ['instagram', 'youtube'] };

function showCreate(kind, trigger, format = 'wordpress') {
  if (!canWrite || (kind === 'material' && !activeOrganization())) return;
  const isProject = kind === 'project';
  const isArticle = format === 'wordpress';
  showDialog(isProject ? 'Создать проект' : materialFormats[format].dialogTitle, `
    <form class="b-demo-form" data-create="${kind}" ${isProject ? '' : `data-format="${format}"`}>
      <label>${isProject ? 'Название проекта' : isArticle ? 'Название статьи' : 'Название материала'}
        <input name="name" required maxlength="${isProject ? 72 : 160}">
      </label>
      ${isProject ? '' : `<label>${isArticle ? 'Фрагмент статьи' : 'Фрагмент текста'} <span>необязательно</span><textarea name="excerpt" rows="3" maxlength="400"></textarea></label>`}
      ${!isProject && !isArticle ? `<fieldset><legend>Площадки</legend>
        ${previewFormatPlatforms[format].map(platform => `<label class="b-stage1-platform"><input type="checkbox" name="destinations" value="${platform}">${platforms[platform]}</label>`).join('')}
      </fieldset><details><summary>Индивидуальный текст площадок</summary>
        ${previewFormatPlatforms[format].map(platform => `<label>${platforms[platform]}<textarea name="override-${platform}" rows="2" maxlength="400" placeholder="Использовать общий текст"></textarea></label>`).join('')}
      </details>` : ''}
      <p class="b-home-notice">Сохранится в этом браузере для просмотра макета.</p>
      <button class="b-a-button primary" type="submit">${isProject ? 'Создать проект' : 'Создать черновик'}</button>
    </form>`, trigger, true);
}

function initialsOf(name) {
  return name.split(/\s+/).slice(0, 2).map(word => [...word][0]).join('').toLocaleUpperCase('ru').slice(0, 2);
}

function commitForm(form) {
  if (!canWrite) return;
  const kind = form.dataset.create;
  const field = form.elements.name;
  const name = field.value.trim();
  if (!name) {
    field.setCustomValidity('Введите название.');
    field.reportValidity();
    return;
  }
  if (kind === 'project') {
    const organization = { id: 'preview-org-' + crypto.randomUUID(), name, initials: initialsOf(name),
      channels: [], articles: [] };
    workspaceState.createdOrganizations.push(organization);
    workspaceState.activeOrganizationId = organization.id;
  } else {
    const current = activeOrganization();
    if (!current) return;
    const isSocial = form.dataset.format !== 'wordpress';
    const destinations = [...form.querySelectorAll('input[name="destinations"]:checked')].map(input => ({
      platform: input.value,
      body: form.elements['override-' + input.value].value.trim() || form.elements.excerpt.value.trim(),
    }));
    const article = {
      id: 'preview-material-' + crypto.randomUUID(),
      materialType: isSocial ? 'SOCIAL' : 'ARTICLE',
      common: { body: form.elements.excerpt.value.trim() },
      destinations,
      title: name,
      excerpt: form.elements.excerpt.value.trim(),
      date: new Date().toISOString(),
      articleState: 'draft',
      format: form.dataset.format,
      publications: destinations.map(destination => ({ platform: destination.platform, status: 'draft' })),
    };
    (workspaceState.addedArticles[current.id] ||= []).unshift(article);
  }
  saveWorkspace();
  root.querySelector('#transition').close();
  closePanel(false);
  render();
  focusMain();
}

function askRemoveChannel(platform, menu) {
  const current = activeOrganization();
  if (!canWrite || !current?.channels.includes(platform)) return;
  menu.open = false;
  showDialog('Удалить канал', `
    <p>Убрать «${escapeText(channelName(current, platform))}» из списка каналов этого макета?</p>
    <button class="b-a-button" type="button" data-action="remove-channel" data-platform="${platform}">Удалить канал</button>
  `, menu.querySelector('summary'));
}

function removeChannel(platform) {
  const current = activeOrganization();
  if (!canWrite || !current?.channels.includes(platform)) return;
  workspaceState.removedChannels ||= {};
  (workspaceState.removedChannels[current.id] ||= []).push(platform);
  saveWorkspace();
  root.querySelector('#transition').close();
  render();
  root.querySelector('.b-channel-card .b-home-card-actions a')?.focus({ preventScroll: true });
}

root.addEventListener('click', event => {
  const target = event.target;
  const materialMenu = target.closest('.b-material-menu');
  closeMaterialMenus(materialMenu);
  const organization = target.closest('[data-organization]');
  if (organization) {
    chooseOrganization(organization.dataset.organization);
    return;
  }
  const link = target.closest('a[data-route]');
  if (link) {
    event.preventDefault();
    let trigger = link;
    if (materialMenu) {
      trigger = materialMenu.querySelector('summary');
      materialMenu.open = false;
    }
    if (openDrawer) {
      trigger = drawerTrigger;
      closePanel(false);
    }
    if (link.dataset.route === '/btty') focusMain();
    else showTransition(link, trigger);
    return;
  }
  const control = target.closest('[data-action]');
  if (!control) return;
  switch (control.dataset.action) {
    case 'open-menu': openPanel('main-panel', control); break;
    case 'open-projects': openPanel('project-panel', control); break;
    case 'close-drawer': closePanel(); break;
    case 'toggle-projects': updateLayout('projectsExpanded', 'toggle-projects'); break;
    case 'toggle-menu': updateLayout('menuCompact', 'toggle-menu'); break;
    case 'close-dialog': root.querySelector('#transition').close(); break;
    case 'create-project': showCreate('project', control); break;
    case 'create-material': {
      const trigger = materialMenu ? materialMenu.querySelector('summary') : control;
      if (materialMenu) materialMenu.open = false;
      showCreate('material', trigger, control.dataset.format);
      break;
    }
    case 'confirm-remove-channel': askRemoveChannel(control.dataset.platform, materialMenu); break;
    case 'remove-channel': removeChannel(control.dataset.platform); break;
    case 'theme':
      theme = theme === 'dark' ? 'light' : 'dark';
      applyTheme();
      control.outerHTML = themeControl();
      root.querySelector('[data-action="theme"]').focus({ preventScroll: true });
      if (parent !== window) parent.postMessage({ type: 'btty-theme', theme }, '*');
      break;
    case 'notifications':
      showDialog('Уведомления', '<p>Новых уведомлений нет.</p>', control);
      break;
    case 'retry':
      scenario = 'filled';
      workspaceState = readStorage(scenarioKey(), blankWorkspaceState());
      render();
      focusMain();
      break;
  }
});

root.addEventListener('submit', event => {
  if (!event.target.matches('[data-create]')) return;
  event.preventDefault();
  commitForm(event.target);
});

root.addEventListener('input', event => {
  if (event.target.matches('[data-create] [name="name"]')) event.target.setCustomValidity('');
});

document.addEventListener('keydown', event => {
  if (root.querySelector('#transition').open) return;
  if (openDrawer) {
    if (event.key === 'Escape') {
      event.preventDefault();
      closePanel();
    }
    if (event.key === 'Tab') {
      const nodes = [...openDrawer.querySelectorAll('a,button,summary')].filter(node =>
        node.getClientRects().length && (node.matches('summary') || !node.closest('details:not([open])')),
      );
      const first = nodes[0];
      const last = nodes.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
    return;
  }
  if (event.key === 'Escape') {
    const menu = root.querySelector('.b-material-menu[open]');
    if (menu) {
      menu.open = false;
      menu.querySelector('summary').focus();
    }
  }
});

smallScreen.addEventListener('change', () => closePanel(false));
window.addEventListener('message', event => {
  if (parent === window || event.source !== parent || event.data?.type !== 'btty-reset-scenario') return;
  if (location.origin !== 'null' && event.origin !== location.origin) return;
  closePanel(false);
  workspaceState = blankWorkspaceState();
  saveWorkspace();
  render();
  focusMain();
});

render();
