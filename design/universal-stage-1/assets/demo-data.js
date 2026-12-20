'use strict';

const demoProfile = { firstName: 'Павел' };

const scenarios = {
  'no-projects': 'Первый вход без проектов',
  empty: 'Новый проект без материалов и каналов',
  'channels-only': 'Каналы подключены, материалов нет',
  one: 'Один черновик',
  drafts: 'Несколько черновиков',
  review: 'Материалы на согласовании',
  filled: 'Заполненный рабочий проект',
  'send-error': 'Ошибки и неопределённые результаты',
  quiet: 'Всё проверено',
  long: 'Длинное название',
  loading: 'Загрузка',
  'load-error': 'Ошибка загрузки',
};

const platforms = {
  wordpress: 'WordPress',
  instagram: 'Instagram',
  youtube: 'YouTube',
  telegram: 'Telegram',
  vk: 'ВКонтакте',
};

const attentionStates = {
  failed: 'Ошибка отправки',
  unknown: 'Итог отправки неизвестен',
  review: 'На согласовании',
  stale: 'Требует актуализации',
};
const statusPriority = ['unknown', 'failed', 'review', 'stale'];

const draftData = [
  {
    id: 'demo-limes',
    title: 'Санитарная обрезка лип на Сосновой аллее',
    excerpt: 'Удалили сухие ветви над прогулочной дорожкой и сохранили естественную форму крон. После обрезки осмотрели места срезов и убрали ветки с аллеи.',
    date: '2026-12-19T13:40:00Z',
    photos: [
      { file: 'limes.jpg', alt: 'Арборист работает в кроне дерева' },
      { file: 'limes-path.jpg', alt: 'Прогулочная дорожка между липами' },
      { file: 'limes-canopy.jpg', alt: 'Крона липы, вид снизу' },
      { file: 'limes-branches.jpg', alt: 'Срезанные ветви у дорожки' },
    ],
  },
  {
    id: 'demo-pines',
    title: 'Удаление аварийной сосны',
    excerpt: 'Разобрали дерево по частям рядом со строениями и расчистили участок после работ.',
    date: '2026-12-18T12:15:00Z',
    photos: [{ file: 'pine.jpg', alt: 'Арборист на сосне рядом с домом' }],
  },
  {
    id: 'demo-oak',
    title: 'Сохранение дуба у летней веранды',
    excerpt: 'Осмотрели развилку ствола и подготовили рекомендации по уходу за деревом рядом с верандой.',
    date: '2026-12-18T10:00:00Z',
  },
  {
    id: 'demo-birches',
    title: 'Осмотр берёз после сильного ветра',
    excerpt: 'Проверили наклон стволов и состояние крон вдоль северной границы учебного участка.',
    date: '2026-12-17T11:00:00Z',
  },
  {
    id: 'demo-maple',
    title: 'Формирующая обрезка молодого клёна',
    excerpt: 'Убрали конкурирующие побеги и сохранили ветви, которые задают форму будущей кроны.',
    date: '2026-12-16T08:30:00Z',
  },
  {
    id: 'demo-apple',
    title: 'Восстановление яблоневого сада',
    excerpt: 'Подготовили план ухода за старым садом и отметили деревья, которым нужна обрезка весной.',
    date: '2026-12-15T10:00:00Z',
  },
];

function sample(index, publicationStates = {}, articleState = 'draft') {
  return {
    ...draftData[index],
    articleState,
    publications: Object.entries(publicationStates).map(([platform, status]) => ({ platform, status })),
  };
}

function demoOrganizations(state) {
  if (state === 'no-projects') return [];
  const channels = ['telegram', 'vk'];
  const organizations = [
    { id: 'arboculture', name: 'Арбокультура', initials: 'АР', channels, articles: [] },
    { id: 'city-gardens', name: 'Городские сады', initials: 'ГС', channels: ['telegram'], articles: [
      { ...sample(3, { telegram: 'review' }), id: 'gardens-birches', title: 'Осмотр берёз в городском саду' },
      { ...sample(4), id: 'gardens-maple', title: 'Уход за клёном на бульваре' },
    ] },
    { id: 'training', name: 'Учебный проект', initials: 'УП', channels: [], articles: [] },
  ];
  const primary = organizations[0];
  switch (state) {
    case 'empty':
      primary.name = 'Новый проект';
      primary.initials = 'НП';
      primary.channels = [];
      break;
    case 'channels-only':
      break;
    case 'one':
      primary.channels = [];
      primary.articles = [sample(0)];
      break;
    case 'drafts':
      primary.articles = [sample(0, { telegram: 'draft', vk: 'draft' }), sample(1, { telegram: 'draft' }), sample(2)];
      break;
    case 'review':
      primary.articles = [sample(0, { telegram: 'review', vk: 'draft' }), sample(1, {}, 'review'), sample(2)];
      break;
    case 'send-error':
      primary.articles = [sample(0, { telegram: 'failed', vk: 'unknown' }), sample(1, { telegram: 'review' }), sample(2, { vk: 'stale' })];
      break;
    case 'quiet':
      primary.articles = [sample(0, { telegram: 'testSent' }), sample(1), sample(2)];
      break;
    default:
      primary.articles = [
        sample(0, { telegram: 'review', vk: 'stale' }),
        sample(1, { telegram: 'testSent', vk: 'scheduled' }),
        sample(2, {}, 'review'),
        sample(3, { telegram: 'failed' }),
        sample(4, { vk: 'stale', telegram: 'manual' }),
        sample(5, { telegram: 'stale' }),
      ];
      if (state === 'long') {
        primary.articles[0].title = 'Санитарная обрезка старовозрастных лип и сохранение дуба у пешеходной дорожки в северной части учебного парка «Сосновая аллея» после сильного ветра';
      }
  }
  return organizations;
}

function statusesOf(article) {
  return [article.articleState, ...article.publications.map(publication => publication.status)];
}

function countMaterials(articles) {
  const counts = { failed: 0, unknown: 0, review: 0, stale: 0, scheduled: 0, testSent: 0, manual: 0, drafts: 0 };
  for (const article of articles) {
    for (const status of statusesOf(article)) {
      if (status === 'draft') counts.drafts++;
      else if (Object.hasOwn(counts, status)) counts[status]++;
    }
  }
  return counts;
}
