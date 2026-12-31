'use client';
import React, { useEffect, useId, useRef, useState } from 'react';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import { FaFeather, FaViber } from '@meronex/icons/fa';
import { useBtty, useBttyData } from './api';
import { BttyIcon } from './icons';
import { SocialToolIcon } from './social-tool-icons';
import { ChannelOrder } from './channel-order';
import { LoadState, WriteOnly } from './ui';
import { channelCatalog, platformFor, type ChannelPlatform, type ConnectionMethod } from './channel-catalog';
import './channels.css';

type Account = {
  integrationId: string;
  picture?: string | null;
  name: string;
  platformKey: string;
  status: 'VERIFIED' | 'UNAVAILABLE' | 'UNKNOWN';
  formats: string[];
  reason?: string;
  wordpressSite?: unknown;
};

type MockAccount = { id: string; platformKey: string; name: string };

const formatLabels: Record<string, string> = {
  post: 'Пост', story: 'История', short_video: 'Reels/Shorts/Clips',
  video: 'Видео', carousel: 'Карусель',
};

function ChannelIcon({ platform }: { platform?: ChannelPlatform }) {
  const key = platform?.key;
  return (
    <span className="b-channel-icon" data-platform={key} aria-hidden="true">
      {key === 'universal' ? <FaFeather /> :
        key === 'viber' ? <FaViber /> :
        key === 'webhook' ? <BttyIcon name="link" /> :
        key === 'rutube' ? 'R' :
        key === 'bitrix' ? '24' :
        key === 'dzen' ? '✦' :
        key ? <PlatformIcon identifier={key} size={36} /> :
        <BttyIcon name="channels" />}
    </span>
  );
}

function ChannelWindow({ title, children, close, full = false }: {
  title: string;
  children: React.ReactNode;
  close: () => void;
  full?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={'b-channel-window' + (full ? ' b-channel-browser' : '')}
      onCancel={event => {
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      onClick={event => {
        if (event.target === event.currentTarget) {
          event.stopPropagation();
          close();
        }
      }}
    >
      <div className="b-channel-window-body">
        <header className="b-channel-window-header">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="b-channel-close" onClick={close} aria-label="Закрыть">
            <BttyIcon name="editorClose" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function PlatformRow({ platform, choose }: { platform: ChannelPlatform; choose: () => void }) {
  const [expanded, setExpanded] = useState(false);
  const infoId = useId();
  return (
    <li className="b-channel-row">
      <div className="b-channel-row-head">
        <button
          type="button"
          className="b-channel-expand"
          aria-expanded={expanded}
          aria-controls={infoId}
          onClick={() => setExpanded(!expanded)}
        >
          <ChannelIcon platform={platform} />
          <span>{platform.name}</span>
          <BttyIcon name="down" />
        </button>
        <button
          type="button"
          className="b-a-button primary"
          aria-label={'Подключить ' + platform.name}
          onClick={choose}
        >
          Подключить
        </button>
      </div>
      <div id={infoId} className="b-channel-description" hidden={!expanded}>
        <p>{platform.description}</p>
        <dl>
          <dt>Что можно опубликовать</dt>
          <dd>{platform.formats}</dd>
          <dt>Аналитика</dt>
          <dd>{platform.analytics}</dd>
          <dt>Входящие</dt>
          <dd>{platform.inbox}</dd>
        </dl>
      </div>
    </li>
  );
}

function TelegramConnection({ connected, back }: {
  connected: (id: string) => void;
  back: () => void;
}) {
  const { request } = useBtty();
  const [address, setAddress] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const token = useRef<HTMLInputElement>(null);

  async function connect(event: React.FormEvent) {
    event.preventDefault();
    if (busy || !token.current) return;
    setError('');
    setBusy(true);
    try {
      const result = await request('/channels/telegram', 'POST', {
        botToken: token.current.value.trim(),
        chat: address.trim(),
      });
      connected(result.integrationId);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="b-telegram-connect" onSubmit={connect} autoComplete="off" onChange={() => setError('')}>
      <p>Создайте бота в @BotFather и добавьте его в свой канал или группу.
        Для канала назначьте бота администратором с правом публикации сообщений.</p>
      <label className="b-telegram-field">Ссылка на канал или группу
        <input required value={address} disabled={busy} placeholder="https://t.me/имя"
          maxLength={256} onChange={event => setAddress(event.target.value)} />
        <span>Для приватного чата вставьте ссылку на любое сообщение в нём.</span>
      </label>
      <label className="b-telegram-field">Токен бота
        <input ref={token} type="password" required disabled={busy} autoComplete="new-password"
          placeholder="Вставьте токен из @BotFather" maxLength={150} />
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="b-channels-actions">
        <button type="button" className="b-a-button" disabled={busy} onClick={back}>Назад</button>
        <button className="b-a-button primary" disabled={busy}>{busy ? 'Проверяем…' : 'Подключить'}</button>
      </div>
    </form>
  );
}

function ConnectionOptions({ platform, close, create, connected }: {
  platform: ChannelPlatform;
  close: () => void;
  create: (name: string) => boolean;
  connected: (id: string) => void;
}) {
  const [selected, setSelected] = useState<ConnectionMethod>();
  const [name, setName] = useState('');
  const [error, setError] = useState(false);
  const title = platform.key === 'universal' ? 'Подключение универсального аккаунта' : 'Подключение ' + platform.name;
  if (selected?.telegramBot) {
    return (
      <ChannelWindow title="Подключение Telegram через бота" close={close}>
        <TelegramConnection connected={connected} back={() => setSelected(undefined)} />
      </ChannelWindow>
    );
  }
  return (
    <ChannelWindow title={title} close={close}>
      <div className="b-channel-options">
        {platform.methods.map(method => (
          <div className="b-channel-option" key={method.title}>
            <ChannelIcon platform={platform} />
            <span>
              <strong>{method.title}</strong>
              <span>{method.description}</span>
            </span>
            <button
              type="button"
              className="b-a-button primary"
              aria-label={'Подключить · ' + method.title}
              aria-expanded={selected === method}
              onClick={() => {
                setSelected(selected === method ? undefined : method);
                setError(false);
              }}
            >
              Подключить
            </button>
          </div>
        ))}
      </div>
      {selected?.preview ? (
        <form className="b-channel-form" onSubmit={event => {
          event.preventDefault();
          if (name.trim()) setError(!create(name.trim()));
        }}>
          <label>
            Название аккаунта
            <input required maxLength={100} value={name} onChange={event => setName(event.target.value)} />
          </label>
          <button className="b-a-button primary" disabled={!name.trim()}>Создать макет</button>
          {error && <p role="alert">Браузер не смог сохранить макет. Проверьте доступ к локальному хранилищу.</p>}
        </form>
      ) : selected && (
        <p className="b-channel-note" role="status">
          Подключение через этот способ пока недоступно. Для проверки выберите макет аккаунта.
        </p>
      )}
    </ChannelWindow>
  );
}

type Channel = MockAccount & { account?: Account; login?: string };
type Preferences = {
  order: string[];
  hidden: string[];
  settings: Record<string, { name: string; login: string }>;
};

const initialPreferences: Preferences = { order: [], hidden: [], settings: {} };

function readPreferences(key: string): Preferences {
  const saved = JSON.parse(localStorage.getItem(key) || 'null');
  if (!saved || !Array.isArray(saved.order) || !Array.isArray(saved.hidden) ||
      !saved.settings || typeof saved.settings !== 'object') return initialPreferences;
  return saved;
}

function AccountIdentity({ channel }: { channel: Channel }) {
  const { account, name } = channel;
  const status = !account || account.wordpressSite ? 'Макет' :
    account.status === 'UNAVAILABLE' ? 'Требует внимания' :
    account.status === 'UNKNOWN' ? 'Нужна проверка' : 'В проекте';
  return (
    <>
      <span className="b-channel-avatar" aria-hidden="true">
        {name.trim().slice(0, 2).toLocaleUpperCase('ru')}
        {account?.picture && <img src={account.picture} alt="" key={account.picture}
          onError={event => { event.currentTarget.hidden = true; }} />}
        <ChannelIcon platform={platformFor(channel.platformKey)} />
      </span>
      <span className="b-channel-name">
        <strong>{name}</strong>
        <span className="b-channel-status">{status}</span>
      </span>
    </>
  );
}

function AccountMenu({ name, select }: {
  name: string;
  select: (action: 'settings' | 'delete') => void;
}) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  function positionMenu() {
    const popup = menu.current;
    if (!popup?.matches(':popover-open') || !trigger.current) return;
    const rect = trigger.current.getBoundingClientRect();
    popup.style.left = Math.max(8, rect.right - popup.offsetWidth) + 'px';
    popup.style.top = (rect.bottom + popup.offsetHeight < window.innerHeight
      ? rect.bottom : Math.max(8, rect.top - popup.offsetHeight)) + 'px';
    popup.querySelector('button')?.focus({ preventScroll: true });
  }
  function choose(action: 'settings' | 'delete') {
    menu.current?.hidePopover();
    select(action);
  }
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="b-channel-more"
        aria-haspopup="menu"
        aria-controls={id}
        aria-label={'Действия канала ' + name}
        popoverTarget={id}
      >
        <SocialToolIcon name="more" />
      </button>
      <div id={id} ref={menu} className="b-channel-menu" popover="auto" role="menu" aria-label={name}
        onToggle={positionMenu}
        onKeyDown={event => {
          if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
          event.preventDefault();
          const buttons = event.currentTarget.querySelectorAll('button');
          buttons[event.target === buttons[0] ? 1 : 0]?.focus();
        }}>
        <button type="button" role="menuitem" onClick={() => choose('settings')}>
          <BttyIcon name="settings" /> Настройки
        </button>
        <button type="button" role="menuitem" onClick={() => choose('delete')}>
          <SocialToolIcon name="trash" /> Удалить
        </button>
      </div>
    </>
  );
}

function ChannelSettings({ channel, close, save, error }: {
  channel: Channel;
  close: () => void;
  error: boolean;
  save: (name: string, login: string) => void;
}) {
  const [name, setName] = useState(channel.name);
  const [login, setLogin] = useState(channel.login || '');
  const account = channel.account;
  return (
    <ChannelWindow title="Настройки канала" close={close}>
      <form className="b-channel-settings" onSubmit={event => {
        event.preventDefault();
        if (name.trim()) save(name.trim(), login.trim());
      }}>
        <div className="b-channel-identity"><AccountIdentity channel={channel} /></div>
        <label>Название
          <input value={name} onChange={event => setName(event.target.value)} required maxLength={100} />
        </label>
        <label>Логин
          <input value={login} onChange={event => setLogin(event.target.value)} maxLength={100} />
        </label>
        {account && account.formats.length > 0 && (
          <p>Форматы в редакторе · {account.formats.map(format => formatLabels[format] || format).join(' · ')}</p>
        )}
        {account?.reason && <p>{account.reason}</p>}
        <p>Название и логин сохраняются в этом браузере для текущего проекта.</p>
        {error && <p role="alert">Браузер не смог сохранить изменения.</p>}
        <button className="b-a-button primary" disabled={!name.trim()}>Сохранить</button>
      </form>
    </ChannelWindow>
  );
}

function readMocks(key: string) {
  const value = JSON.parse(localStorage.getItem(key) || '[]');
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is MockAccount =>
    typeof item?.id === 'string' && typeof item.name === 'string' &&
    typeof item.platformKey === 'string' && !!platformFor(item.platformKey)
  );
}

export function Channels() {
  const user = useUser();
  const { role } = useBtty();
  const state = useBttyData<Account[]>('/content/capabilities');
  const storageKey = user?.orgId && user.id
    ? 'btty.channel-mocks.v1.' + JSON.stringify([user.orgId, user.id])
    : '';
  const [mocks, setMocks] = useState<MockAccount[]>([]);
  const [preferences, setPreferences] = useState(initialPreferences);
  const [action, setAction] = useState<{ type: 'settings' | 'delete'; channel: Channel }>();
  const [storageError, setStorageError] = useState(false);
  const [success, setSuccess] = useState(false);
  const [panel, setPanel] = useState<'help' | 'connect'>();
  const [selected, setSelected] = useState<ChannelPlatform>();
  const accounts = state.error ? [] : state.data || [];
  const canWrite = role === 'ADMIN' || role === 'SUPERADMIN';
  const settingsKey = storageKey && storageKey + '.settings';
  const all: Channel[] = [
    ...accounts.map(account => ({ ...account, id: account.integrationId, account })),
    ...mocks,
  ];
  const rank = new Map(preferences.order.map((id, index) => [id, index]));
  const channels = all
    .filter(channel => !preferences.hidden.includes(channel.id))
    .sort((a, b) => (rank.get(a.id) ?? Infinity) - (rank.get(b.id) ?? Infinity))
    .map(channel => {
      const saved = preferences.settings[channel.id];
      return typeof saved?.name === 'string' && typeof saved.login === 'string'
        ? { ...channel, name: saved.name, login: saved.login }
        : channel;
    });

  useEffect(() => {
    setMocks([]);
    setPreferences(initialPreferences);
    setAction(undefined);
    setStorageError(false);
    setSuccess(false);
    setPanel(undefined);
    setSelected(undefined);
    if (!storageKey) return;
    try {
      setMocks(readMocks(storageKey));
      setPreferences(readPreferences(storageKey + '.settings'));
    } catch {
      // The list of project accounts is still available without browser storage.
    }
  }, [storageKey]);

  function close() {
    setSelected(undefined);
    setAction(undefined);
    setPanel(undefined);
    setStorageError(false);
  }

  function connected(id: string) {
    close();
    if (preferences.hidden.includes(id)) {
      savePreferences({ ...preferences, hidden: preferences.hidden.filter(item => item !== id) });
    }
    setSuccess(true);
    void state.reload();
  }

  function savePreferences(next: Preferences) {
    if (!settingsKey || !canWrite) return;
    try {
      localStorage.setItem(settingsKey, JSON.stringify(next));
      setPreferences(next);
      close();
    } catch {
      setStorageError(true);
    }
  }

  function remove(channel: Channel) {
    if (!canWrite || !storageKey) return;
    if (channel.account) {
      savePreferences({ ...preferences, hidden: [...preferences.hidden, channel.id] });
      return;
    }
    try {
      const next = readMocks(storageKey).filter(item => item.id !== channel.id);
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMocks(next);
      const settings = { ...preferences.settings };
      delete settings[channel.id];
      savePreferences({ ...preferences, settings, order: preferences.order.filter(id => id !== channel.id) });
    } catch {
      setStorageError(true);
    }
  }

  function createMock(name: string) {
    if (!storageKey || !selected || !canWrite) return false;
    try {
      const next = [...readMocks(storageKey), { id: crypto.randomUUID(), name, platformKey: selected.key }];
      localStorage.setItem(storageKey, JSON.stringify(next));
      setMocks(next);
      close();
      return true;
    } catch {
      return false;
    }
  }

  return (
    <section className="b-channels">
      <header className="b-channels-head">
        <div>
          <h1>Каналы</h1>
          <p>Подключение аккаунтов социальных сетей позволит публиковать новые посты, отвечать на сообщения и комментарии, а также просматривать аналитику.</p>
        </div>
        <div className="b-channels-actions">
          <WriteOnly>
            <button type="button" className="b-a-button primary" onClick={() => {
              setSuccess(false);
              setPanel('connect');
            }}>
              Подключить аккаунт
            </button>
          </WriteOnly>
          <button type="button" className="b-a-button" onClick={() => setPanel('help')}>
            <BttyIcon name="info" /> Как это работает
          </button>
        </div>
      </header>
      <LoadState {...state} />
      {success && <p className="b-channel-success" role="status">Подключение прошло успешно</p>}
      {storageError && !action && <p role="alert">Браузер не смог сохранить изменения.</p>}
      {!state.loading && !state.error && (
        <>
          <ChannelOrder
            items={channels}
            editable={canWrite}
            reorder={order => savePreferences({ ...preferences, order })}
          >
            {channel => (
              <>
                <AccountIdentity channel={channel} />
                {canWrite && (
                  <AccountMenu name={channel.name} select={type => setAction({ type, channel })} />
                )}
              </>
            )}
          </ChannelOrder>
          {!channels.length && <p>В списке пока нет аккаунтов.</p>}
          {canWrite && preferences.hidden.length > 0 && (
            <button type="button" className="b-a-textlink b-channel-restore"
              onClick={() => savePreferences({ ...preferences, hidden: [] })}>
              Показать скрытые каналы
            </button>
          )}
        </>
      )}
      {canWrite && action?.type === 'settings' && (
        <ChannelSettings channel={action.channel} close={close} error={storageError} save={(name, login) =>
          savePreferences({
            ...preferences,
            settings: { ...preferences.settings, [action.channel.id]: { name, login } },
          })
        } />
      )}
      {canWrite && action?.type === 'delete' && (
        <ChannelWindow title="Удалить канал?" close={close}>
          <div className="b-channel-help">
            <p>{action.channel.name}</p>
            <p>{action.channel.account
              ? 'Канал будет скрыт в этом браузере. Вернуть его можно кнопкой «Показать скрытые каналы».'
              : 'Макет и его настройки будут удалены из этого браузера.'}</p>
            {storageError && <p role="alert">Браузер не смог сохранить изменения.</p>}
            <div className="b-channels-actions">
              <button type="button" className="b-a-button" onClick={close}>Отмена</button>
              <button type="button" className="b-a-button primary" onClick={() => remove(action.channel)}>Удалить</button>
            </div>
          </div>
        </ChannelWindow>
      )}
      {panel === 'help' && (
        <ChannelWindow title="Как это работает" close={close}>
          <div className="b-channel-help">
            <p>Раскройте площадку, чтобы увидеть описание. Кнопка «Подключить» показывает доступные способы.</p>
            <p>В этой версии можно создать макет для списка каналов. Он хранится в браузере для текущего проекта.</p>
            <p>Перетаскивайте каналы за шесть точек. Порядок сохраняется для этого проекта в браузере.</p>
            <p>Выберите подключённый Telegram в редакторе, чтобы опубликовать текстовый пост через своего бота.</p>
          </div>
        </ChannelWindow>
      )}
      {panel === 'connect' && canWrite && (
        <ChannelWindow title="Подключение аккаунта" close={close} full>
          <ul className="b-channel-catalog">
            {channelCatalog.map(platform => (
              <PlatformRow key={platform.key} platform={platform} choose={() => setSelected(platform)} />
            ))}
          </ul>
          {selected && (
            <ConnectionOptions platform={selected} close={() => setSelected(undefined)}
              create={createMock} connected={connected} />
          )}
        </ChannelWindow>
      )}
    </section>
  );
}
