export type ConnectionMethod = {
  title: string;
  description: string;
  preview?: boolean;
};

export type ChannelPlatform = {
  key: string;
  name: string;
  description: string;
  methods: ConnectionMethod[];
};

const preview: ConnectionMethod = {
  title: 'Макет аккаунта',
  description: 'Посмотрите, как канал будет выглядеть в списке. Макет хранится в этом браузере.',
  preview: true,
};

const direct: ConnectionMethod = {
  title: 'Через аккаунт площадки',
  description: 'Войдите на площадку и выберите профиль, которым управляете.',
};

const analytics: ConnectionMethod = {
  title: 'Аккаунт конкурента',
  description: 'Выберите открытый профиль для наблюдения за его публикациями и статистикой.',
};

function channel(
  key: string,
  name: string,
  description: string,
  methods: ConnectionMethod[] = [direct]
): ChannelPlatform {
  return { key, name, description, methods: [...methods, preview] };
}

export const channelCatalog: ChannelPlatform[] = [
  {
    key: 'universal',
    name: 'Универсальный',
    description: 'Виртуальный канал для площадки, которой нет в списке.',
    methods: [{ ...preview, title: 'Универсальный аккаунт' }],
  },
  channel('wordpress', 'WordPress', 'Записи и страницы сайта. Для статьи доступны рубрики, миниатюра и настройки SEO.', [
    {
      title: 'Сайт WordPress',
      description: 'Укажите адрес сайта и используйте учётную запись с правом редактировать материалы.',
    },
  ]),
  channel('max', 'MAX', 'Публикации в канале и сообщения от имени бота.', [
    { title: 'Через бота Бэтти', description: 'Добавьте бота в канал и разрешите ему публиковать сообщения.' },
    { title: 'Через своего бота', description: 'Для компании с доступом к MAX Business и собственным ботом.' },
  ]),
  channel('vk', 'ВКонтакте', 'Записи на стене сообщества и личной страницы.', [
    { title: 'Через ВКонтакте', description: 'Выберите личную страницу или сообщество, в котором у вас есть права на публикацию.' },
    analytics,
  ]),
  channel('instagram', 'Instagram', 'Публикации, карусели, истории и Reels для профессионального профиля.', [
    { title: 'Через Instagram', description: 'Войдите в профессиональный аккаунт Instagram.' },
    { title: 'Через Facebook', description: 'Выберите страницу Facebook, связанную с профилем Instagram.' },
    analytics,
  ]),
  channel('telegram', 'Telegram', 'Посты в каналах и группах с фотографиями, видео и файлами.', [
    { title: 'Через бота', description: 'Создайте бота в @BotFather и добавьте его в свой канал или группу.' },
    { title: 'Через приложение Telegram', description: 'Подтвердите вход в приложении Telegram с помощью QR-кода.' },
  ]),
  channel('youtube', 'YouTube', 'Видеоролики и Shorts на вашем канале.', [
    { title: 'Через Google', description: 'Войдите в Google и выберите канал YouTube, которым управляете.' },
  ]),
  channel('facebook', 'Facebook', 'Публикации на страницах, которыми вы управляете.', [direct, analytics]),
  channel('tiktok', 'TikTok', 'Видео и публикации с фотографиями.', [
    direct,
    { title: 'Бизнес-аккаунт', description: 'Для публикаций от имени компании через TikTok for Business.' },
  ]),
  channel('rutube', 'RUTUBE', 'Видеоролики для вашего канала.'),
  channel('ok', 'Одноклассники', 'Публикации на странице или в группе.', [direct, analytics]),
  channel('dzen', 'Дзен', 'Статьи, посты и видео для канала.'),
  channel('pinterest', 'Pinterest', 'Пины с изображениями и ссылками на выбранной доске.'),
  channel('linkedin', 'LinkedIn', 'Посты для личного профиля и страницы компании.', [
    { title: 'Личный профиль', description: 'Публикации от вашего имени.' },
    { title: 'Страница компании', description: 'Выберите страницу, которой вы управляете.' },
  ]),
  channel('x', 'X (Twitter)', 'Короткие сообщения, изображения и видео.'),
  channel('threads', 'Threads', 'Текстовые публикации и обсуждения с фотографиями и видео.'),
  channel('reddit', 'Reddit', 'Посты в выбранном сообществе.'),
  channel('discord', 'Discord', 'Сообщения в текстовом канале сервера.', [
    { title: 'Через бота', description: 'Выберите сервер и канал, в который бот сможет отправлять сообщения.' },
  ]),
  channel('viber', 'Viber', 'Сообщения для подписчиков канала.'),
  channel('bluesky', 'Bluesky', 'Посты с текстом, ссылками и изображениями.'),
  channel('mastodon', 'Mastodon', 'Посты в профиле на выбранном сервере.', [
    { title: 'Через сервер Mastodon', description: 'Выберите сервер, на котором зарегистрирован ваш профиль.' },
  ]),
  channel('medium', 'Medium', 'Статьи в блоге или издании.'),
  channel('bitrix', 'Битрикс24', 'Сообщения в ленте компании.'),
  channel('tumblr', 'Tumblr', 'Записи и медиа в вашем блоге.'),
  channel('webhook', 'Webhook', 'Передача материала во внешний сервис по HTTP.', [
    { title: 'Входящий адрес приложения', description: 'Для обмена данными потребуется адрес, на который приложение принимает запросы.' },
  ]),
];

export function platformFor(key: string) {
  const aliases: Record<string, string> = {
    'instagram-standalone': 'instagram',
    'linkedin-page': 'linkedin',
    'tiktok-business': 'tiktok',
    odnoklassniki: 'ok',
    twitter: 'x',
  };
  return channelCatalog.find(item => item.key === (aliases[key] || key));
}
