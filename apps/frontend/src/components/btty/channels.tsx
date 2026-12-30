'use client';
import React, { useEffect, useId, useRef, useState } from 'react';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { PlatformIcon } from '@gitroom/frontend/components/ui/platform.icon.component';
import { FaFeather, FaViber } from '@meronex/icons/fa';
import { useBtty, useBttyData } from './api';
import { BttyIcon } from './icons';
import { LoadState, WriteOnly } from './ui';
import { channelCatalog, platformFor, type ChannelPlatform, type ConnectionMethod } from './channel-catalog';
import './channels.css';

type Account = {
  integrationId: string;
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
        <span>{platform.methods.map(method => method.title).join(' · ')}</span>
      </div>
    </li>
  );
}

function ConnectionOptions({ platform, close, create }: {
  platform: ChannelPlatform;
  close: () => void;
  create: (name: string) => boolean;
}) {
  const [selected, setSelected] = useState<ConnectionMethod>();
  const [name, setName] = useState('');
  const [error, setError] = useState(false);
  return (
    <ChannelWindow title={'Подключение ' + platform.name} close={close}>
      <div className="b-channel-options">
        {platform.methods.map(method => (
          <button
            key={method.title}
            type="button"
            className="b-channel-option"
            aria-expanded={selected === method}
            onClick={() => {
              setSelected(selected === method ? undefined : method);
              setError(false);
            }}
          >
            <span>
              <strong>{method.title}</strong>
              <span>{method.description}</span>
            </span>
            <BttyIcon name="chevron" />
          </button>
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

function AccountRow({ account, mock }: { account: Account | MockAccount; mock: boolean }) {
  const platform = platformFor(account.platformKey);
  const isPreview = mock || ('wordpressSite' in account && !!account.wordpressSite);
  const status = isPreview ? 'Макет' :
    'status' in account && account.status === 'UNAVAILABLE' ? 'Требует внимания' :
    'status' in account && account.status === 'UNKNOWN' ? 'Нужна проверка' : 'В проекте';
  return (
    <details className="b-channel-account">
      <summary>
        <span className="b-channel-avatar" aria-hidden="true">
          {account.name.trim().slice(0, 2).toLocaleUpperCase('ru')}
          <ChannelIcon platform={platform} />
        </span>
        <span className="b-channel-name">
          <strong>{account.name}</strong>
          <span>{platform?.name || account.platformKey}</span>
        </span>
        <span className="b-channel-status">{status}</span>
        <BttyIcon name="down" />
      </summary>
      <div className="b-channel-description">
        {'formats' in account ? (
          <>
            {account.formats.length > 0 && (
              <p>Форматы в редакторе{' '}
                {account.formats.map(format => formatLabels[format] || format).join(' · ')}
              </p>
            )}
            {account.reason && <p>{account.reason}</p>}
          </>
        ) : (
          <p>Макет доступен в этом браузере. Для выбора в редакторе понадобится подключение аккаунта.</p>
        )}
      </div>
    </details>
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
  const [panel, setPanel] = useState<'help' | 'connect'>();
  const [selected, setSelected] = useState<ChannelPlatform>();
  const accounts = state.error ? [] : state.data || [];
  const canWrite = role === 'ADMIN' || role === 'SUPERADMIN';

  useEffect(() => {
    setMocks([]);
    setPanel(undefined);
    setSelected(undefined);
    if (!storageKey) return;
    try {
      setMocks(readMocks(storageKey));
    } catch {
      // The list of project accounts is still available without browser storage.
    }
  }, [storageKey]);

  function close() {
    setSelected(undefined);
    setPanel(undefined);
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
          <p>Выберите площадку и способ подключения аккаунта.</p>
        </div>
        <div className="b-channels-actions">
          <WriteOnly>
            <button type="button" className="b-a-button primary" onClick={() => setPanel('connect')}>
              <BttyIcon name="plus" /> Подключить аккаунт
            </button>
          </WriteOnly>
          <button type="button" className="b-a-button" onClick={() => setPanel('help')}>
            <BttyIcon name="info" /> Как это работает
          </button>
        </div>
      </header>
      <LoadState {...state} />
      {!state.loading && !state.error && (
        <div className="b-channel-accounts">
          {accounts.map(account => <AccountRow key={account.integrationId} account={account} mock={false} />)}
          {mocks.map(account => <AccountRow key={account.id} account={account} mock />)}
          {!accounts.length && !mocks.length && <p>В проекте пока нет аккаунтов.</p>}
        </div>
      )}
      {panel === 'help' && (
        <ChannelWindow title="Как это работает" close={close}>
          <div className="b-channel-help">
            <p>Раскройте площадку, чтобы увидеть описание. Кнопка «Подключить» показывает доступные способы.</p>
            <p>В этой версии можно создать макет для списка каналов. Он хранится в браузере для текущего проекта.</p>
            <p>Аккаунты проекта можно выбрать в редакторе. Реальные подключения и отправка публикаций пока отключены.</p>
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
            <ConnectionOptions platform={selected} close={() => setSelected(undefined)} create={createMock} />
          )}
        </ChannelWindow>
      )}
    </section>
  );
}
