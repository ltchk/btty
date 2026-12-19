'use client';
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { ApiError, errorText, useBtty, useBttyData } from './api';
import { MediaViewer } from './media-viewer';
import { useUnsaved } from './unsaved';
import './publication-media.css';
import {
  Action,
  dateText,
  Empty,
  Field,
  LoadState,
  Panel,
  WriteOnly,
} from './ui';
type MediaRef = { assetVersionId: string; cover: boolean };
const Assets = createContext<any>(null);
const noop = (_v: boolean) => {};
export function CaseAssetsProvider({
  caseId,
  children,
}: {
  caseId: string;
  children: React.ReactNode;
}) {
  const state = useBttyData('/cases/' + caseId + '/assets'),
    { backendUrl } = useVariables(),
    [viewer, setViewer] = useState<{ ids: string[]; index: number }>();
  const byVersion = useMemo(
    () =>
      new Map<string, any>(
        (state.data || []).flatMap((a: any) =>
          a.versions.map((v: any) => [
            v.id,
            {
              ...v,
              asset: a,
              label: v.media?.originalName || 'Файл · версия ' + v.number,
            },
          ])
        )
      ),
    [state.data]
  );
  const url = useCallback(
    (id: string) =>
      backendUrl +
      '/btty/v1/cases/' +
      caseId +
      '/asset-versions/' +
      encodeURIComponent(id) +
      '/download',
    [backendUrl, caseId]
  );
  const preview = useCallback((id: string, ids?: string[]) => {
    const list = Array.from(new Set(ids?.length ? ids : [id]));
    if (!list.includes(id)) list.unshift(id);
    setViewer({ ids: list, index: list.indexOf(id) });
  }, []);
  const viewing = viewer && byVersion.get(viewer.ids[viewer.index]);
  return (
    <Assets.Provider
      value={{
        ...state,
        caseId,
        assets: state.data || [],
        byVersion,
        url,
        preview,
      }}
    >
      {children}
      {viewer && (
        <MediaViewer
          item={{
            id: viewer.ids[viewer.index],
            label: viewing?.label || 'Исторический файл',
            mime: viewing?.mime,
            number: viewing?.number,
          }}
          index={viewer.index}
          total={viewer.ids.length}
          url={url(viewer.ids[viewer.index])}
          move={(delta) =>
            setViewer((v) =>
              v
                ? {
                    ...v,
                    index: Math.max(
                      0,
                      Math.min(v.ids.length - 1, v.index + delta)
                    ),
                  }
                : v
            )
          }
          close={() => setViewer(undefined)}
        />
      )}
    </Assets.Provider>
  );
}
export const useCaseAssets = () => useContext(Assets);
export function AssetThumbnail({
  id,
  compact = false,
  controls = !compact,
}: {
  id: string;
  compact?: boolean;
  controls?: boolean;
}) {
  const ctx = useCaseAssets(),
    v = ctx?.byVersion.get(id);
  if (!ctx) return null;
  if (!v)
    return (
      <p className="b-muted">
        {ctx.loading ? 'Загрузка медиа…' : 'Исторический файл'}{' '}
        <a className="b-link" href={ctx.url(id)} download>
          Скачать
        </a>
      </p>
    );
  return (
    <div>
      {v?.mime.startsWith('video/') ? (
        <video
          src={ctx.url(id)}
          controls={controls}
          preload="none"
          aria-label={v.label}
          style={compact ? { maxHeight: 90 } : undefined}
        />
      ) : (
        <img
          src={ctx.url(id)}
          loading="lazy"
          alt={v?.label || 'Историческое изображение'}
          style={compact ? { maxHeight: 90, objectFit: 'contain' } : undefined}
        />
      )}
    </div>
  );
}
export function AssetPreview({ id, ids }: { id: string; ids?: string[] }) {
  const ctx = useCaseAssets(),
    v = ctx?.byVersion.get(id);
  if (!ctx) return null;
  // Unknown historical references expose a protected download, never nested links/buttons.
  if (!v) return <AssetThumbnail id={id} compact />;
  return (
    <button
      type="button"
      className="b-media-preview"
      onClick={() => ctx.preview(id, ids)}
      aria-label={'Просмотреть · ' + v.label}
    >
      <AssetThumbnail id={id} controls={false} />
    </button>
  );
}
export function MediaSelection({
  value,
  onChange,
  onInsert,
  readonly = false,
}: {
  value: MediaRef[];
  onChange: (v: MediaRef[]) => void;
  onInsert?: (id: string, label: string) => void;
  readonly?: boolean;
}) {
  const ctx = useCaseAssets(),
    group = useId(),
    [expanded, setExpanded] = useState(false);
  if (!ctx) return null;
  const move = (i: number, delta: number) => {
    const copy = [...value];
    [copy[i], copy[i + delta]] = [copy[i + delta], copy[i]];
    onChange(copy);
  };
  return (
    <section className="b-stack">
      <div className="b-row">
        <h3>Медиа материала · {value.length}</h3>
        {!readonly && (
          <Action secondary onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Скрыть выбор' : 'Выбрать медиа объекта'}
          </Action>
        )}
      </div>
      {value.length ? (
        value.map((ref, i) => {
          const v = ctx.byVersion.get(ref.assetVersionId);
          return (
            <div className="b-media-card" key={ref.assetVersionId}>
              <div className="b-row">
                <strong>
                  {i + 1}. {v?.label || 'Исторический файл'}
                </strong>
                <span className="b-muted">
                  Версия {v?.number || 'сохранена'}
                </span>
              </div>
              <AssetPreview
                id={ref.assetVersionId}
                ids={value.map((x) => x.assetVersionId)}
              />
              {!readonly && (
                <div className="b-actions" style={{ marginTop: 10 }}>
                  <Action
                    secondary
                    disabled={i === 0}
                    onClick={() => move(i, -1)}
                    aria-label={'Выше · ' + (v?.label || i + 1)}
                  >
                    ↑ Выше
                  </Action>
                  <Action
                    secondary
                    disabled={i === value.length - 1}
                    onClick={() => move(i, 1)}
                    aria-label={'Ниже · ' + (v?.label || i + 1)}
                  >
                    ↓ Ниже
                  </Action>
                  <label className="b-checkbox">
                    <input
                      type="radio"
                      name={group}
                      checked={ref.cover}
                      onChange={() =>
                        onChange(
                          value.map((x, j) => ({ ...x, cover: j === i }))
                        )
                      }
                    />
                    Обложка
                  </label>
                  <Action
                    secondary
                    onClick={() => onChange(value.filter((_, j) => j !== i))}
                  >
                    Убрать из материала
                  </Action>
                  {onInsert && v?.mime.startsWith('image/') && (
                    <Action
                      secondary
                      onClick={() => onInsert(ref.assetVersionId, v.label)}
                    >
                      Вставить в текст
                    </Action>
                  )}
                </div>
              )}
              <a className="b-link" href={ctx.url(ref.assetVersionId)} download>
                Скачать файл
              </a>
            </div>
          );
        })
      ) : (
        <p className="b-muted">
          Медиа не выбраны. Общие файлы хранятся во вкладке «Медиа объекта».
        </p>
      )}
      {expanded && !readonly && (
        <>
          <LoadState {...ctx} />
          <div className="b-media-grid">
            {ctx.assets
              .filter((a: any) => !a.archived)
              .map((a: any) => {
                const v = a.versions[0],
                  checked = value.some((x) => x.assetVersionId === v.id);
                return (
                  <label className="b-media-card b-stack" key={a.id}>
                    <AssetThumbnail id={v.id} compact />
                    <span>
                      {v.media?.originalName || 'Файл'} · версия {v.number}
                    </span>
                    <span className="b-checkbox">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={!checked && value.length >= 100}
                        onChange={() =>
                          onChange(
                            checked
                              ? value.filter((x) => x.assetVersionId !== v.id)
                              : [
                                  ...value,
                                  { assetVersionId: v.id, cover: false },
                                ]
                          )
                        }
                      />
                      Выбрать
                    </span>
                  </label>
                );
              })}
          </div>
          {!ctx.assets.length && (
            <Empty>
              Сначала добавьте фотографии или видео в медиатеку объекта.
            </Empty>
          )}
          <p className="b-muted">
            Один файл можно выбрать для нескольких площадок без копирования.
            Новая версия файла не подменяет ранее выбранные версии.
          </p>
        </>
      )}
    </section>
  );
}
export function CaseMedia({
  onDirty = noop,
}: {
  onDirty?: (v: boolean) => void;
}) {
  const ctx = useCaseAssets(),
    usage = useBttyData('/cases/' + ctx.caseId + '/asset-usage'),
    { busy } = useBtty(),
    [picker, setPicker] = useState(false),
    [versionOf, setVersionOf] = useState<any>(),
    [pending, setPending] = useState(false),
    [showArchived, setShowArchived] = useState(false);
  const pendingChanged = useCallback(
    (v: boolean) => {
      setPending(v);
      onDirty(v);
    },
    [onDirty]
  );
  const closePicker = () => {
    if (
      busy ||
      (pending &&
        !window.confirm(
          'Файл уже загружен, но привязка не подтверждена. Закрыть выбор? Файл останется в медиатеке Postiz.'
        ))
    )
      return;
    setPicker(false);
    setVersionOf(undefined);
  };
  const visible = ctx.assets.filter((a: any) => showArchived || !a.archived);
  const gallery = visible.map((a: any) => a.versions[0]?.id).filter(Boolean);
  return (
    <>
      <Panel title="Общие фотографии и видео" className="b-file-gallery">
        <p className="b-muted">
          Файлы из медиатеки Postiz фиксируются как защищённые версии.
          Используемые файлы и медиа истории нельзя удалить.
        </p>
        <WriteOnly>
          <div className="b-actions" style={{ margin: '16px 0' }}>
            <Action
              disabled={busy || picker || ctx.loading || !!ctx.error}
              onClick={() => {
                if (busy || picker || ctx.loading || ctx.error) return;
                setVersionOf(undefined);
                setPicker(true);
              }}
            >
              Добавить медиа из Postiz
            </Action>
            <a className="b-link" href="/media">
              Открыть медиатеку Postiz ↗
            </a>
          </div>
        </WriteOnly>
        <div className="b-actions">
          <Action
            secondary
            disabled={busy || ctx.loading}
            onClick={() => {
              void ctx.reload();
              void usage.reload();
            }}
          >
            Обновить медиа
          </Action>
          {ctx.assets.some((a: any) => a.archived) && (
            <label className="b-checkbox">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
              />
              Показать скрытые из выбора
            </label>
          )}
        </div>
        <LoadState {...ctx} />
        <LoadState {...usage} />
        {picker && (
          <NativeMediaPicker
            versionOf={versionOf}
            onPending={pendingChanged}
            close={closePicker}
            complete={() => {
              setPicker(false);
              setVersionOf(undefined);
            }}
          />
        )}
        {ctx.assets.length === 100 && (
          <p className="b-alert">
            Показаны первые100 файлов объекта. Большие медиатеки требуют
            последующей пагинации API.
          </p>
        )}
        <div className="b-media-grid">
          {visible.map((a: any) => {
            const v = a.versions[0],
              uses = (usage.data || []).filter(
                (x: any) => x.assetVersionId === v.id
              );
            return (
              <article className="b-media-card b-stack" key={a.id}>
                <AssetPreview id={v.id} ids={gallery} />
                <strong>{v.media?.originalName || 'Файл'}</strong>
                {a.archived && (
                  <span className="b-badge">
                    Скрыт из нового выбора · история сохранена
                  </span>
                )}
                <p className="b-muted">
                  Версия {v.number} · {(v.byteSize / 1024 / 1024).toFixed(2)}{' '}
                  MiB · {v.mime}
                </p>
                <span className="b-badge">
                  {usage.loading
                    ? 'Проверяем использование…'
                    : usage.error
                    ? 'Использование не проверено'
                    : uses.length
                    ? 'Текущая версия в редакциях: ' + uses.length
                    : usage.data?.length === 1000
                    ? 'Показана часть истории связей'
                    : 'Текущая версия пока не выбрана'}
                </span>
                <a className="b-link" href={ctx.url(v.id)} download>
                  Скачать
                </a>
                <WriteOnly>
                  <Action
                    secondary
                    disabled={
                      busy || picker || a.archived || ctx.loading || !!ctx.error
                    }
                    onClick={() => {
                      setVersionOf(a);
                      setPicker(true);
                    }}
                  >
                    Добавить версию файла
                  </Action>
                </WriteOnly>
                <details>
                  <summary>Версии и использование</summary>
                  {a.versions.map((version: any) => (
                    <section className="b-history-row" key={version.id}>
                      <strong>Версия {version.number}</strong>
                      <Action
                        secondary
                        onClick={() =>
                          ctx.preview(
                            version.id,
                            a.versions.map((x: any) => x.id)
                          )
                        }
                      >
                        Просмотреть версию {version.number}
                      </Action>
                      <p className="b-muted">{dateText(version.createdAt)}</p>
                      <a className="b-link" href={ctx.url(version.id)} download>
                        Скачать эту версию
                      </a>
                      <details>
                        <summary>Контрольная сумма SHA-256</summary>
                        <code style={{ overflowWrap: 'anywhere' }}>
                          {version.sha256}
                        </code>
                      </details>
                      {(usage.data || [])
                        .filter((x: any) => x.assetVersionId === version.id)
                        .map((u: any, i: number) => (
                          <p key={i} className="b-muted">
                            {u.revision.title || 'Материал'} · редакция{' '}
                            {u.revision.number}
                            {u.cover ? ' · обложка' : ''}
                          </p>
                        ))}
                    </section>
                  ))}
                </details>
              </article>
            );
          })}
        </div>
        {!visible.length && !ctx.loading && !ctx.error && (
          <Empty>
            У объекта пока нет общих медиа. Можно загрузить файл или выбрать
            существующий из Postiz.
          </Empty>
        )}
        {usage.data?.length === 1000 && (
          <p className="b-muted">Показаны первые1000 связей с редакциями.</p>
        )}
      </Panel>
    </>
  );
}
function NativeMediaPicker({
  versionOf,
  close,
  onPending,
  complete,
}: {
  versionOf?: any;
  close: () => void;
  onPending: (v: boolean) => void;
  complete: () => void;
}) {
  const ctx = useCaseAssets(),
    { request, run, busy } = useBtty(),
    { backendUrl } = useVariables(),
    [page, setPage] = useState(1),
    [search, setSearch] = useState(''),
    [data, setData] = useState<any>(),
    [error, setError] = useState(''),
    [pending, setPending] = useState<any>(),
    [loading, setLoading] = useState(false),
    input = useRef<HTMLInputElement>(null);
  useUnsaved(!!pending || busy);
  useEffect(() => {
    onPending(!!pending);
    return () => onPending(false);
  }, [pending, onPending]);
  const native = useCallback(
    async (path: string, options: RequestInit = {}) => {
      const controller = new AbortController(),
        timer = setTimeout(() => controller.abort(), 30000);
      try {
        const r = await window.fetch(backendUrl + path, {
          ...options,
          credentials: 'include',
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!r.ok) throw new ApiError(r.status, '');
        return await r.json();
      } catch (e) {
        if (e instanceof ApiError) throw e;
        throw new Error(errorText(0));
      } finally {
        clearTimeout(timer);
      }
    },
    [backendUrl]
  );
  useEffect(() => {
    let active = true;
    setLoading(true);
    const timer = setTimeout(() => {
      native('/media?page=' + page + '&search=' + encodeURIComponent(search))
        .then((v) => {
          if (active) {
            setData(v);
            setError('');
          }
        })
        .catch((e) => {
          if (active) setError(e.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [native, page, search]);
  const attach = async (m: any) => {
    await request('/cases/' + ctx.caseId + '/assets', 'POST', {
      mediaId: m.id,
      sourceSystem: versionOf?.sourceSystem || 'postiz',
      externalId: versionOf?.externalId || m.id,
      expectedVersion: versionOf?.version || 0,
      sourceVersion: m.id,
    });
    await ctx.reload();
    complete();
  };
  const upload = (file?: File) => {
    if (!file || busy || ctx.loading || ctx.error) return;
    if (
      file.type &&
      ![
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
        'video/mp4',
      ].includes(file.type)
    ) {
      setError(
        'Выберите фото JPEG, PNG, WebP, GIF или видео MP4. Формат дополнительно проверяется сервером по содержимому.'
      );
      return;
    }
    if (file.size > 100 * 1024 * 1024) {
      setError('Для этого локального этапа выбирайте файлы до100 MiB.');
      return;
    }
    void run(async () => {
      const form = new FormData();
      form.append('file', file);
      let m: any;
      try {
        m = await native('/media/upload-simple', {
          method: 'POST',
          body: form,
        });
        setPending(m);
      } catch (e) {
        const message =
          e instanceof ApiError && e.status < 500
            ? e.message
            : 'Результат загрузки не подтверждён. Проверьте медиатеку Postiz перед повторной загрузкой.';
        setError(message);
        throw new Error(message);
      }
      try {
        await attach(m);
      } catch (e) {
        setError((e as Error).message);
        await ctx.reload();
        throw e;
      }
    }, 'Файл добавлен в медиатеку объекта');
  };
  return (
    <Panel
      title={versionOf ? 'Новая версия файла' : 'Выбор из медиатеки Postiz'}
    >
      <p className="b-muted">
        {versionOf
          ? 'История и выбранные ранее версии сохранятся.'
          : 'Физический файл уже хранится в Postiz; здесь создаётся защищённая ссылка для объекта.'}
      </p>
      <div className="b-actions">
        <Action
          secondary
          disabled={busy || !!pending || ctx.loading || !!ctx.error}
          onClick={() => input.current?.click()}
        >
          Загрузить фотографию или видео
        </Action>
        <Action secondary disabled={busy} onClick={close}>
          Закрыть выбор
        </Action>
      </div>
      <input
        ref={input}
        hidden
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,video/mp4"
        onChange={(e) => {
          upload(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      <Field label="Поиск в медиатеке Postiz">
        <input
          type="search"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
        />
      </Field>
      {pending && (
        <div className="b-alert">
          Файл уже загружен в Postiz. При ошибке привязки повторите только
          добавление в объект.
          <Action
            secondary
            disabled={busy}
            onClick={() =>
              void run(() => attach(pending), 'Файл привязан к объекту')
            }
          >
            Повторить привязку файла
          </Action>
        </div>
      )}
      {loading && <p role="status">Загрузка…</p>}
      {error && (
        <p className="b-alert b-danger" role="alert">
          {error}
        </p>
      )}
      <div className="b-media-grid">
        {data?.results.map((m: any) => (
          <article className="b-media-card b-stack" key={m.id}>
            <strong>{m.originalName || m.name}</strong>
            <p className="b-muted">{dateText(m.createdAt)}</p>
            <Action
              secondary
              disabled={busy}
              onClick={() => void run(() => attach(m), 'Медиа добавлено')}
            >
              Выбрать файл
            </Action>
          </article>
        ))}
      </div>
      {data?.results.length === 0 && <Empty>Файлы не найдены.</Empty>}
      <div className="b-row">
        <Action
          secondary
          disabled={page <= 1 || loading}
          onClick={() => setPage(page - 1)}
        >
          Предыдущие файлы
        </Action>
        <span>
          Страница {page} из {data?.pages || 1}
        </span>
        <Action
          secondary
          disabled={page >= (data?.pages || 1) || loading}
          onClick={() => setPage(page + 1)}
        >
          Следующие файлы
        </Action>
      </div>
    </Panel>
  );
}
