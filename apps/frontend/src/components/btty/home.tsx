'use client';
import './home.css';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { useBtty, useBttyData } from './api';
import { articleExcerpt } from './case-overview';
import { CreateCase } from './create-case';
import { Dialog } from './dialog';
import { BttyIcon, BttyIconName } from './icons';
import { CreatePublication } from './publications';
import { dateText, Field, LoadState, platforms, WriteOnly } from './ui';

type Material = {
  id: string;
  title: string;
  body: string;
  format: string;
  updatedAt: string;
  platforms: string[];
  photos: string[];
  photoCount: number;
  review: boolean;
  stale: boolean;
  failed: boolean;
  unknown: boolean;
};
type Channel = {
  id: string;
  name: string | null;
  customName: string | null;
  providerIdentifier: string;
  picture: string | null;
};
type HomeCounts = {
  cases: number;
  draftCases: number;
  review: number;
  unknown: number;
  failed: number;
  stale: number;
  scheduled: number;
  manualPublished: number;
  testPublished: number;
};
type HomeData = {
  materials: Material[];
  counts: HomeCounts;
  channels: Channel[];
};
const statuses = [
  ['unknown', 'Итог отправки неизвестен', 'info'],
  ['failed', 'Ошибка отправки', 'close'],
  ['review', 'На согласовании', 'review'],
  ['stale', 'Требует актуализации', 'history'],
] as const;
const formats = {
  post: { label: 'Пост', icon: 'doc', title: 'Создать пост' },
  story: { label: 'История', icon: 'history', title: 'Создать историю' },
  short_video: {
    label: 'Reels/Shorts/Clips',
    icon: 'video',
    title: 'Создать Reels/Shorts/Clips',
  },
} as const;
type SocialFormat = keyof typeof formats;
const greetingPhrases = [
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
  'Выберем публикацию для согласования?',
  'Какие материалы готовим сегодня?',
  'Набросаем план статьи?',
  'Что нового для читателей?',
];

function newGreeting() {
  const hour = new Date().getHours();
  const salutation =
    hour >= 5 && hour < 12
      ? 'Доброе утро'
      : hour >= 12 && hour < 18
      ? 'Добрый день'
      : 'Добрый вечер';
  return {
    salutation,
    phrase: greetingPhrases[Math.floor(Math.random() * greetingPhrases.length)],
  };
}

function Greeting() {
  const user = useUser();
  const id = user?.id;
  const [greeting, setGreeting] = useState<{
    salutation: string;
    phrase: string;
  }>();
  useEffect(() => {
    const key = 'btty.greeting.v1.' + (id || 'anonymous');
    try {
      const stored = sessionStorage.getItem(key);
      const value = stored ? JSON.parse(stored) : newGreeting();
      if (!stored) sessionStorage.setItem(key, JSON.stringify(value));
      setGreeting(value);
    } catch {
      setGreeting(newGreeting());
    }
  }, [id]);
  const name = user?.name?.trim().split(/\s+/)[0];
  return (
    <h1>
      {greeting
        ? `${greeting.salutation}${name ? ', ' + name : ''}. ${greeting.phrase}`
        : 'Бэтти'}
    </h1>
  );
}

function HomeMenu({
  label,
  summary,
  children,
  className = '',
}: {
  label: string;
  summary: BttyIconName;
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDetailsElement>(null);
  const close = (focus = false) => {
    if (!ref.current?.open) return;
    ref.current.open = false;
    if (focus) ref.current.querySelector('summary')?.focus();
  };
  useEffect(() => {
    const outside = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close();
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  return (
    <details
      ref={ref}
      className={'b-home-menu ' + className}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && ref.current?.open) {
          event.stopPropagation();
          close(true);
        }
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) close();
      }}
    >
      <summary className="b-shell-icon" aria-label={label} title={label}>
        <BttyIcon name={summary} />
      </summary>
      <div
        className="b-home-popup"
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a,button')) close(true);
        }}
      >
        {children}
      </div>
    </details>
  );
}

const localPlatformIcons = new Set([
  'bluesky',
  'discord',
  'facebook',
  'gmb',
  'instagram',
  'instagram-standalone',
  'linkedin',
  'linkedin-page',
  'mastodon',
  'pinterest',
  'reddit',
  'slack',
  'telegram',
  'threads',
  'tiktok',
  'tiktok-business',
  'vk',
  'wordpress',
  'x',
  'youtube',
]);
function PlatformBadge({ platform }: { platform: string }) {
  const label = platforms[platform] || platform;
  return localPlatformIcons.has(platform) ? (
    <img
      src={'/icons/platforms/' + platform + '.png'}
      alt={label}
      title={label}
    />
  ) : (
    <span
      className="b-home-platform-fallback"
      role="img"
      aria-label={label}
      title={label}
    >
      {label.slice(0, 2).toUpperCase()}
    </span>
  );
}

function PhotoPreviews({ material }: { material: Material }) {
  const { backendUrl } = useVariables();
  const extra = material.photoCount - material.photos.length;
  return (
    <div className="b-home-photos">
      {material.photos.length ? (
        material.photos.map((id, i) => (
          <div className="b-home-thumb" key={id}>
            <img
              src={
                backendUrl +
                '/btty/v1/cases/' +
                material.id +
                '/asset-versions/' +
                id +
                '/download'
              }
              alt={'Фото ' + (i + 1)}
              loading="lazy"
            />
            {extra > 0 && i === material.photos.length - 1 && (
              <span
                className="b-home-photo-count"
                title={`Всего ${material.photoCount} фото`}
                aria-label={`Ещё ${extra} фото`}
              >
                +{extra}
              </span>
            )}
          </div>
        ))
      ) : (
        <div
          className="b-home-thumb b-home-placeholder"
          role="img"
          aria-label="Нет фотографии"
        >
          <BttyIcon name="media" />
        </div>
      )}
    </div>
  );
}

function CardFooter({ material }: { material: Material }) {
  const ref = useRef<HTMLElement>(null);
  const [stacked, setStacked] = useState(false);
  useEffect(() => {
    const footer = ref.current;
    const channels = footer?.querySelector('.b-home-platforms');
    if (!footer || !channels || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      setStacked(
        channels.getBoundingClientRect().width > footer.clientWidth / 2
      );
    });
    observer.observe(footer);
    observer.observe(channels);
    return () => observer.disconnect();
  }, []);
  return (
    <footer
      ref={ref}
      className={'b-home-card-footer' + (stacked ? ' is-stacked' : '')}
    >
      <ul className="b-home-platforms" aria-label="Площадки">
        {Array.from(new Set(['wordpress', ...material.platforms])).map(
          (platform) => (
            <li key={platform}>
              <PlatformBadge platform={platform} />
            </li>
          )
        )}
      </ul>
      <div className="b-home-statuses">
        {statuses
          .filter(([key]) => material[key])
          .map(([key, label, icon]) => (
            <span
              key={key}
              className="b-home-status"
              data-status={key}
              role="img"
              tabIndex={0}
              aria-label={label}
            >
              <BttyIcon name={icon} />
              <span aria-hidden="true" className="b-home-tooltip">
                {label}
              </span>
            </span>
          ))}
      </div>
    </footer>
  );
}

function MaterialCard({ material }: { material: Material }) {
  const url = '/btty/cases/' + material.id;
  const article = url + '?tab=article';
  return (
    <article className="b-home-material">
      <header>
        <time dateTime={material.updatedAt}>
          {dateText(material.updatedAt)}
        </time>
        <HomeMenu
          label={'Действия с материалом: ' + material.title}
          summary="more"
        >
          <Link href={article}>Открыть статью</Link>
          <Link href={url}>Открыть карточку объекта</Link>
          {material.platforms.length > 0 && (
            <Link href={url + '?tab=publications'}>
              Публикации по площадкам
            </Link>
          )}
          {(material.failed || material.unknown) && (
            <Link href={url + '?tab=review'}>Проверить отправку</Link>
          )}
        </HomeMenu>
      </header>
      <h3>
        <Link href={article} title={material.title}>
          {material.title}
        </Link>
      </h3>
      <p className="b-home-excerpt">
        {articleExcerpt(material.body, material.format)}
      </p>
      <PhotoPreviews material={material} />
      <CardFooter material={material} />
    </article>
  );
}

function MaterialSection({
  title,
  id,
  materials,
  link,
  empty,
}: {
  title: string;
  id: string;
  materials: Material[];
  link?: { href: string; text: string };
  empty: string;
}) {
  return (
    <section className="b-home-materials" aria-labelledby={id}>
      <header className="b-home-sectionhead">
        <h2 id={id}>{title}</h2>
        {link && (
          <Link className="b-a-textlink" href={link.href}>
            {link.text}
          </Link>
        )}
      </header>
      {materials.length ? (
        <div className="b-home-grid">
          {materials.map((material) => (
            <MaterialCard key={material.id} material={material} />
          ))}
        </div>
      ) : (
        <p className="b-home-muted">{empty}</p>
      )}
    </section>
  );
}

function Schedule({ counts }: { counts: HomeCounts }) {
  return (
    <details className="b-home-schedule b-home-panel">
      <summary>
        Расписание и результаты <BttyIcon name="down" />
      </summary>
      <div>
        {[
          ['Запланировано · тест', counts.scheduled, '/btty/calendar'],
          [
            'Ручные отметки',
            counts.manualPublished,
            '/btty/cases?filter=published',
          ],
          [
            'Тестовые отправки',
            counts.testPublished,
            '/btty/cases?filter=published',
          ],
        ].map(([label, count, href]) => (
          <Link key={label} href={String(href)}>
            <span>{label}</span>
            <strong>{count}</strong>
          </Link>
        ))}
      </div>
    </details>
  );
}

function Attention({ counts }: { counts: HomeCounts }) {
  if (!counts.unknown && !counts.failed && !counts.stale) return null;
  return (
    <section
      className="b-home-panel b-home-attention"
      aria-labelledby="home-attention"
    >
      <h2 id="home-attention">Требуют внимания</h2>
      {counts.unknown > 0 && (
        <>
          <Link href="/btty/cases?filter=errors" data-problem="true">
            <BttyIcon name="info" />
            <span>Итог отправки неизвестен</span>
            <strong>{counts.unknown}</strong>
          </Link>
          <p className="b-home-warning">
            Сверьте итог на площадке перед повторной отправкой.
          </p>
        </>
      )}
      {counts.failed > 0 && (
        <Link href="/btty/cases?filter=errors" data-problem="true">
          <BttyIcon name="close" />
          <span>Ошибки отправки</span>
          <strong>{counts.failed}</strong>
        </Link>
      )}
      {counts.stale > 0 && (
        <Link href="/btty/cases?filter=attention">
          <BttyIcon name="history" />
          <span>Требуют актуализации</span>
          <strong>{counts.stale}</strong>
        </Link>
      )}
    </section>
  );
}

function ChannelRow({ channel }: { channel: Channel }) {
  const name =
    channel.customName ||
    channel.name ||
    platforms[channel.providerIdentifier] ||
    channel.providerIdentifier;
  const picture =
    channel.picture && /^(?:https?:\/\/|\/(?!\/))/i.test(channel.picture)
      ? channel.picture
      : null;
  const [failedPicture, setFailedPicture] = useState(false);
  const href = '/launches?bttyChannel=' + encodeURIComponent(channel.id);
  return (
    <li className="b-home-channel-row">
      <div className="b-home-avatar">
        {picture && !failedPicture ? (
          <img
            src={picture}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setFailedPicture(true)}
          />
        ) : (
          <span aria-hidden="true">
            {Array.from(name).slice(0, 2).join('').toLocaleUpperCase('ru')}
          </span>
        )}
        <span className="b-home-avatar-badge">
          <PlatformBadge platform={channel.providerIdentifier} />
        </span>
      </div>
      <span className="b-home-channel-name" title={name}>
        {name}
      </span>
      <WriteOnly>
        <HomeMenu label={'Действия с каналом ' + name} summary="more">
          <Link href={href + '&bttyAction=settings'}>
            <BttyIcon name="settings" />
            Настройки
          </Link>
          <Link href={href + '&bttyAction=reconnect'}>
            <BttyIcon name="redo" />
            Переподключить
          </Link>
          <Link href={href + '&bttyAction=delete'}>
            <BttyIcon name="close" />
            Удалить
          </Link>
        </HomeMenu>
      </WriteOnly>
    </li>
  );
}

function Channels({
  channels,
  centered,
}: {
  channels: Channel[];
  centered?: boolean;
}) {
  return (
    <section
      className={
        'b-home-panel b-home-channels' + (centered ? ' b-home-empty-card' : '')
      }
      aria-labelledby="home-channels"
    >
      <div className={centered ? 'b-home-empty-body' : undefined}>
        {centered && <BttyIcon name="channels" />}
        <h2 id="home-channels">Каналы</h2>
        {channels.length ? (
          <ul>
            {channels.map((channel) => (
              <ChannelRow key={channel.id} channel={channel} />
            ))}
          </ul>
        ) : (
          <p className="b-home-muted">Подключённых каналов пока нет.</p>
        )}
      </div>
      <div className="b-home-card-actions">
        <WriteOnly>
          <Link className="b-a-button" href="/btty/channels">
            Подключить аккаунт
          </Link>
        </WriteOnly>
      </div>
    </section>
  );
}

function CreateControl({
  onCreate,
}: {
  onCreate: (format: 'wordpress' | SocialFormat) => void;
}) {
  return (
    <WriteOnly>
      <div className="b-home-create" role="group" aria-label="Создать материал">
        <button
          className="b-a-button primary b-home-create-main"
          aria-label="Создать статью для WordPress"
          onClick={() => onCreate('wordpress')}
        >
          Создать
        </button>
        <HomeMenu
          label="Другие форматы материалов"
          summary="down"
          className="b-home-create-menu"
        >
          {Object.entries(formats).map(([key, value]) => (
            <button key={key} onClick={() => onCreate(key as SocialFormat)}>
              <BttyIcon name={value.icon} />
              {value.label}
            </button>
          ))}
        </HomeMenu>
      </div>
    </WriteOnly>
  );
}

function CreateMaterialDialog({
  format,
  close,
  hasCases,
}: {
  format: 'wordpress' | SocialFormat;
  close: () => void;
  hasCases: boolean;
}) {
  const router = useRouter(),
    { busy } = useBtty();
  const [caseId, setCaseId] = useState(''),
    [dirty, setDirty] = useState(false);
  const [makeCase, setMakeCase] = useState(!hasCases);
  const cases = useBttyData<{ rows: { id: string; title: string }[] }>(
    format !== 'wordpress' && !makeCase && !caseId
      ? '/catalog/cases?limit=100'
      : null
  );
  const done = useCallback(
    (id: string) => {
      if (format === 'wordpress') {
        close();
        router.push('/btty/cases/' + id + '?tab=article');
      } else {
        setDirty(false);
        setCaseId(id);
      }
    },
    [format, close, router]
  );
  const cancel = () => {
    if (
      !busy &&
      (!dirty || window.confirm('Закрыть форму с несохранёнными изменениями?'))
    )
      close();
  };
  return (
    <Dialog
      title={
        format === 'wordpress'
          ? 'Создать статью для WordPress'
          : formats[format].title
      }
      close={cancel}
      busy={busy}
    >
      {format === 'wordpress' || (makeCase && !caseId) ? (
        <CreateCase done={done} onDirty={setDirty} />
      ) : caseId ? (
        <div className="b-a-dialog-body">
          <CreatePublication
            caseId={caseId}
            fixedFormat={format}
            initialPlatform={format === 'story' ? 'instagram' : 'telegram'}
            onDirty={setDirty}
            done={async () => {
              close();
              router.push('/btty/cases/' + caseId + '?tab=publications');
            }}
          />
        </div>
      ) : (
        <div className="b-a-dialog-body b-stack">
          <LoadState {...cases} />
          {cases.data && !cases.error && (
            <Field label="Основная статья">
              <select
                value={caseId}
                onChange={(event) => setCaseId(event.target.value)}
              >
                <option value="">Выберите объект</option>
                {cases.data.rows.map((row) => (
                  <option key={row.id} value={row.id}>
                    {row.title}
                  </option>
                ))}
              </select>
            </Field>
          )}
          <button className="b-a-button" onClick={() => setMakeCase(true)}>
            Создать новый объект
          </button>
        </div>
      )}
    </Dialog>
  );
}

export function Overview() {
  const state = useBttyData<HomeData>('/home');
  const data = state.error ? undefined : state.data;
  const [creating, setCreating] = useState<'wordpress' | SocialFormat | null>(
    null
  );
  const close = useCallback(() => setCreating(null), []);
  const hasCases = !!data?.counts.cases;
  const materials = data?.materials || [];
  return (
    <section className="b-home">
      <header className="b-home-head">
        <Greeting />
        {hasCases && <CreateControl onCreate={setCreating} />}
      </header>
      <LoadState {...state} />
      {data &&
        (hasCases ? (
          <div className="b-home-columns">
            <div className="b-home-materials-column">
              <MaterialSection
                title="Черновики"
                id="home-drafts"
                materials={materials.filter((m) => !m.review)}
                link={{ href: '/btty/cases', text: 'Весь контент' }}
                empty="Черновиков пока нет."
              />
              <MaterialSection
                title="На согласовании"
                id="home-review"
                materials={materials.filter((m) => m.review)}
                link={
                  data.counts.review
                    ? { href: '/btty/review', text: 'Открыть список' }
                    : undefined
                }
                empty="Нет материалов на согласовании."
              />
              <div className="b-home-meta">
                <Link href="/btty/cases">Объектов: {data.counts.cases}</Link>
                <Link href="/btty/cases?filter=draft">
                  Черновиков: {data.counts.draftCases}
                </Link>
              </div>
            </div>
            <aside
              className="b-home-services"
              aria-label="Каналы и состояние материалов"
            >
              <Channels channels={data.channels} />
              <Attention counts={data.counts} />
              <Schedule counts={data.counts} />
            </aside>
          </div>
        ) : (
          <div className="b-home-empty-layout">
            <section className="b-home-panel b-home-empty-card">
              <div className="b-home-empty-body">
                <BttyIcon name="doc" />
                <h2>Материалов пока нет</h2>
                <p className="b-home-muted">
                  Начните с основной статьи. Версии для площадок можно
                  подготовить позже.
                </p>
              </div>
              <div className="b-home-card-actions">
                <CreateControl onCreate={setCreating} />
              </div>
            </section>
            <Channels
              channels={data.channels}
              centered={!data.channels.length}
            />
            <Schedule counts={data.counts} />
          </div>
        ))}
      {creating && (
        <WriteOnly>
          <CreateMaterialDialog
            format={creating}
            close={close}
            hasCases={hasCases}
          />
        </WriteOnly>
      )}
    </section>
  );
}
