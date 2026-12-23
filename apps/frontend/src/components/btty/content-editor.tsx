'use client';
import 'reflect-metadata';
import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormProvider, useForm } from 'react-hook-form';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import {useLaunchStore} from '@gitroom/frontend/components/new-launch/store';
import { Editor } from '@gitroom/frontend/components/new-launch/editor';
import { Providers } from '@gitroom/frontend/components/new-launch/providers/show.all.providers';
import { getProviderSettingsMeta } from '@gitroom/frontend/components/new-launch/providers/high.order.provider';
import { GeneralPreviewComponent } from '@gitroom/frontend/components/launches/general.preview.component';
import { IntegrationContext } from '@gitroom/frontend/components/launches/helpers/use.integration';
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import { useBtty, useBttyData } from './api';
import {
  Action,
  Field,
  LoadState,
  WriteOnly,
  dateText,
  reviewLabels,
  platforms,
} from './ui';
import { Dialog } from './dialog';
import { defaultZone, localInput, timeZones, zonedISO } from './time';
import { ScheduleTime, resolveScheduleTime } from './schedule-time';
import { useUnsaved } from './unsaved';
import './home.css';
import './content-editor.css';
import { AccountAvatar } from './account-avatar';
import { BttyIcon } from './icons';
import { BttyNativeLocale } from './native-locale';
import { SocialVersionTabs, SocialFormatPicker, SocialPreview, supportsSocialFormat, sameSocialMedia } from './social-workspace';
import { SocialHeaderControls } from './social-header';

type Media = { id: string; path: string; frozen?: boolean };
type Content = {
  title?: string;
  body: string;
  format: string;
  media?: any[];
  settings?: Record<string, any>;
};
type Destination = {
  clientId: string;
  id?: string;
  integrationId: string;
  platformKey: string;
  formatKey: string;
  overrides: Partial<Content>;
  pictures?: Media[];
};
const labels: Record<string, string> = {
  post: 'Пост',
  story: 'История',
  short_video: 'Reels / Shorts / Clips',
  video: 'Видео',
  carousel: 'Карусель',
};
const id = () => crypto.randomUUID();
function PreviewForm({settings, children}: {settings: any; children: React.ReactNode}) {
  const form = useForm({values: settings || {}});
  return <FormProvider {...form}>{children}</FormProvider>;
}

// Native Tiptap/uploader/media handlers can retain their initial callbacks.
// Resolve them against the latest props of this keyed editor instance, rather
// than a destination object or recipient count captured before a later edit.
// An unmounted account editor cannot update a different active account.
function SocialNativeEditor(props: React.ComponentProps<typeof Editor>) {
  const latest = useRef(props), mounted = useRef(true);
  latest.current = props;
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);
  const [handlers] = useState(() => ({
    onChange: (body: string) => {
      if (mounted.current && !latest.current.readOnly) latest.current.onChange?.(body);
    },
    setImages: (media: any[]) => {
      if (mounted.current && !latest.current.readOnly) latest.current.setImages?.(media);
    },
    appendImages: (media: any[]) => {
      if (mounted.current && !latest.current.readOnly) latest.current.appendImages?.(media);
    },
  }));
  return <Editor {...props} {...handlers} />;
}
const empty: Content = { body: '', format: 'html', settings: {} };

// Only the settings/preview leaf components are reused. The native modal's
// /posts writer, automation hooks and shared composer state are never mounted.
function ProviderFields({
  platform,
  readOnly,
  settings,
  onChange,
  children,
}: {
  platform: string;
  readOnly?: boolean;
  settings: any;
  onChange: (v: any) => void;
  children: React.ReactNode;
}) {
  const meta = getProviderSettingsMeta(
    Providers.find((p) => p.identifier === platform)?.component
  );
  const form = useForm({ values: settings || {} }),
    change = useRef(onChange);
  change.current = onChange;
  useEffect(() => {
    const sub = form.watch((value) => change.current(value));
    return () => sub.unsubscribe();
  }, [form]);
  const Settings = meta?.SettingsComponent;
  return (
    <FormProvider {...form}>
      {Settings && (
        <div className="b-social-provider">
          <fieldset disabled={readOnly}><Settings values={settings} /></fieldset>
        </div>
      )}
      {children}
    </FormProvider>
  );
}
export function SocialEditor({
  contentId,
  initialFormat = 'post',
}: {
  contentId?: string;
  initialFormat?: string;
}) {
  const router = useRouter(),
    { request, run, busy, role } = useBtty(),
    { backendUrl } = useVariables();
  const loaded = useBttyData(contentId ? '/content/' + contentId : null),
    accounts = useBttyData<any[]>('/content/capabilities');
  const [item, setItem] = useState<any>(),
    [title, setTitle] = useState(''),
    [format, setFormat] = useState(
      labels[initialFormat] ? initialFormat : 'post'
    ),
    [common, setCommon] = useState<Content>(empty),
    [pictures, setPictures] = useState<Media[]>([]),
    [destinations, setDestinations] = useState<Destination[]>([]),
    [current, setCurrent] = useState('common'),
    [dirty, setDirty] = useState(false),
    [selected, setSelected] = useState<string[]>([]),
    [zone, setZone] = useState(defaultZone),
    [when, setWhen] = useState('NOW'),
    [at, setAt] = useState(() => localInput(new Date(Date.now() + 3600000))),
    [offsets, setOffsets] = useState<Record<string, string>>({}),
    [individual, setIndividual] = useState<Record<string, string>>({}),
    [preview, setPreview] = useState<any>(),
    [history, setHistory] = useState<any>(),
    [revisions, setRevisions] = useState<any[]>([]),
    [tab, setTab] = useState('edit'),
    [previewMode, setPreviewMode] = useState<'mobile' | 'desktop'>('mobile'),
    [mobilePane, setMobilePane] = useState('editor'),
    [sideMode, setSideMode] = useState<'preview'|'discussion'>('preview'),
    [sideCollapsed, setSideCollapsed] = useState(false),
    [topActions, setTopActions] = useState<HTMLElement | null>(null);
  useEffect(() => setTopActions(document.getElementById('b-social-top-actions')), []);
  const assetMime = useRef<Record<string, string>>({});
  const mediaState = useBttyData<any[]>(
    contentId ? '/content/' + contentId + '/assets' : null
  );
  const materialId = useRef(contentId),
    createKey = useRef(id()),
    writeKeys = useRef(new Map<string, string>()),
    hydrated = useRef(false);
  const uploading=useLaunchStore(state=>state.locked);
  useUnsaved(dirty||uploading);
  const url = (asset: string, owner = materialId.current) =>
    backendUrl +
    '/btty/v1/content/' +
    owner +
    '/asset-versions/' +
    asset +
    '/download?filename=' +
    asset +
    (assetMime.current[asset] === 'video/mp4' ? '.mp4' : '.image');
  useEffect(() => {
    if (!loaded.data || hydrated.current) return;
    hydrated.current = true;
    const value = loaded.data;
    setItem(value);
    materialId.current = value.id;
    setTitle(value.title);
    setFormat(value.formatKey || 'post');
    const shared = value.common?.content || empty;
    setCommon(shared);
    setPictures(
      (shared.media || []).map((m: any) => ({
        id: m.assetVersionId,
        path: url(m.assetVersionId, value.id),
        frozen: true,
      }))
    );
    setDestinations(
      value.publications
        .filter((p: any) => p.kind === 'STANDALONE' && !p.archived)
        .map((p: any) => ({
          clientId: p.clientId,
          id: p.id,
          integrationId: p.integrationId || '',
          platformKey: p.platformKey,
          formatKey: p.formatKey,
          overrides: {
            ...p.overrides,
            ...(Object.keys(p.deliveryConfig?.providerSettings || {}).length
              ? {
                  settings: {
                    ...p.content.settings,
                    ...p.deliveryConfig.providerSettings,
                  },
                }
              : {}),
          },
          pictures: p.overrides.media?.map((m: any) => ({
            id: m.assetVersionId,
            path: url(m.assetVersionId, value.id),
            frozen: true,
          })),
        }))
    );
  }, [loaded.data]);
  useEffect(() => {
    if (!mediaState.data) return;
    for (const a of mediaState.data)
      for (const v of a.versions) assetMime.current[v.id] = v.mime;
    setPictures((rows) =>
      rows.map((m) => (m.frozen ? { ...m, path: url(m.id) } : m))
    );
    setDestinations((rows) =>
      rows.map((d) => ({
        ...d,
        pictures: d.pictures?.map((m) =>
          m.frozen ? { ...m, path: url(m.id) } : m
        ),
      }))
    );
  }, [mediaState.data]);
  useEffect(() => {
    setCurrent(value => destinations.length === 1 ? destinations[0].clientId
      : !destinations.length || (value !== 'common' && !destinations.some(d => d.clientId === value)) ? 'common' : value);
  }, [destinations]);
  const edit = () => {
    setDirty(true);
    setPreview(undefined);
  };
  const destination = destinations.find((d) => d.clientId === current),
    account = accounts.data?.find(
      (a) => a.integrationId === destination?.integrationId
    ),
    effective = { ...common, ...destination?.overrides },
    shownPictures = destination?.pictures || pictures;
  const update = (patch: Partial<Content>) => {
    edit();
    if (destination && !(destinations.length === 1 && 'body' in patch && !Object.prototype.hasOwnProperty.call(destination.overrides, 'body')))
      setDestinations((rows) =>
        rows.map((d) =>
          d.clientId === destination.clientId
            ? { ...d, overrides: { ...d.overrides, ...patch } }
            : d
        )
      );
    else setCommon((c) => ({ ...c, ...patch }));
  };
  const mediaChange = (media: Media[]) => {
    if (sameSocialMedia(media, shownPictures)) return;
    edit();
    if (destination && !(destinations.length === 1 && !destination.pictures))
      setDestinations((rows) =>
        rows.map((d) => (d.clientId === destination.clientId ? { ...d, pictures: media } : d))
      );
    else setPictures(media);
  };
  const write = async (path: string, method: string, body: any) => {
    const signature = JSON.stringify([path, method, body]);
    let key = writeKeys.current.get(signature);
    if (!key) {
      key = id();
      writeKeys.current.set(signature, key);
    }
    const result = await request(path, method, body, key);
    writeKeys.current.delete(signature);
    return result;
  };
  async function freeze(owner: string, media: Media[]) {
    const result = [];
    for (const m of media) {
      if (m.frozen) {
        result.push({ assetVersionId: m.id, cover: false });
        continue;
      }
      const registered = await request(
        '/content/' + owner + '/assets',
        'POST',
        {
          mediaId: m.id,
          sourceSystem: 'manual',
          externalId: m.id,
          expectedVersion: 0,
        }
      );
      assetMime.current[registered.revision.id] = registered.revision.mime;
      result.push({ assetVersionId: registered.revision.id, cover: false });
    }
    if (result[0]) result[0].cover = true;
    return result;
  }
  async function save() {
    if(uploading)throw new Error('Дождитесь окончания загрузки файлов.');
    let owner = materialId.current;
    const original = owner ? await request('/content/' + owner) : null;
    if (original && item && original.version !== item.version)
      throw new Error(
        'Материал изменился в другом окне. Ваш текст остаётся в редакторе; обновите данные и сравните редакции.'
      );
    if (!owner) {
      const created = await request(
        '/content',
        'POST',
        { type: 'SOCIAL', format, title },
        createKey.current
      );
      owner = created.id;
      materialId.current = owner;
    }
    const media = await freeze(owner!, pictures);
    const bound: {clientId:string;platformKey:string;formatKey:string;integrationId:string|null;overrides:any}[] = [];
    for (const d of destinations) {
      const overrides: any = { ...d.overrides };
      if (d.pictures) overrides.media = await freeze(owner!, d.pictures);
      bound.push({
        clientId: d.clientId,
        platformKey: d.platformKey,
        formatKey: d.formatKey,
        integrationId: d.integrationId || null,
        overrides,
      });
    }
    const latest = await request('/content/' + owner);
    if (
      original &&
      JSON.stringify([
        original.title,
        original.formatKey,
        original.publications,
      ]) !==
        JSON.stringify([latest.title, latest.formatKey, latest.publications])
    )
      throw new Error(
        'Во время загрузки файлов материал изменился. Сохранение остановлено; ваш текст остаётся в редакторе.'
      );
    await write('/content/' + owner, 'PATCH', {
      expectedVersion: latest.version,
      title,
      format,
      common: { ...common, media },
      destinations: bound,
    });
    const fresh = await request('/content/' + owner);
    setItem(fresh);
    setDirty(false);
    setPictures(
      media.map((m: any) => ({
        id: m.assetVersionId,
        path: url(m.assetVersionId, owner),
        frozen: true,
      }))
    );
    setDestinations((rows) =>
      rows.map((d) => {
        const p = fresh.publications.find(
          (p: any) => p.clientId === d.clientId
        );
        return {
          ...d,
          id: p?.id,
          pictures: d.pictures?.map((_, i) => ({
            id: bound.find((b) => b.clientId === d.clientId)!.overrides.media[i]
              .assetVersionId,
            path: url(
              bound.find((b) => b.clientId === d.clientId)!.overrides.media[i]
                .assetVersionId,
              owner
            ),
            frozen: true,
          })),
        };
      })
    );
    if (!contentId) {
      window.history.replaceState(null, '', '/btty/content/' + owner);
    }
    return fresh;
  }
  const pubs = (item?.publications || []).filter(
    (p: any) => !p.archived && p.kind !== 'COMMON'
  );
  async function prepare(purpose: string) {
    if(uploading)throw new Error('Дождитесь окончания загрузки файлов.');
    if (dirty) throw new Error('Сначала сохраните изменения.');
    let fresh = await request('/content/' + materialId.current);
    const chosen = selected.length
      ? fresh.publications.filter((p: any) => selected.includes(p.id))
      : fresh.publications.filter(
          (p: any) => !p.archived && p.kind !== 'COMMON'
        );
    if (!chosen.length) throw new Error('Выберите хотя бы один канал.');
    // Explicit test-only configuration. No real transport is selectable here.
    if (['APPROVE', 'DISPATCH'].includes(purpose)) {
      for (const p of chosen) {
        if (!p.integrationId)
          throw new Error('Выберите аккаунт для каждой публикации.');
        if (
          p.deliveryConfig?.mode !== 'FAKE'
        )
          await request(
            '/content/' + fresh.id + '/publications/' + p.id + '/target',
            'PATCH',
            {
              expectedVersion: p.version,
              expectedDeliveryVersion: p.deliveryVersion,
              integrationId: p.integrationId,
              target: {
                mode: 'FAKE',
                recipientKey: 'fake:' + p.id,
                ...(p.deliveryConfig?.providerSettings?{providerSettings:p.deliveryConfig.providerSettings}:{}),
              },
            }
          );
      }
      fresh = await request('/content/' + fresh.id);
      setItem(fresh);
    }
    const schedule =
      when === 'NOW'
        ? { when: 'NOW', timeZone: zone }
        : {
            when: 'SCHEDULE',
            at: resolveScheduleTime(at, zone, offsets.common),
            timeZone: zone,
          };
    const v = await request('/review/preview', 'POST', {
      purpose,
      selection: selected.length
        ? { kind: 'SELECTED', publicationIds: selected }
        : { kind: 'ALL_CURRENT_CONTENT', contentItemId: fresh.id },
      ...(purpose === 'DISPATCH'
        ? {
            schedule,
            plans: chosen
              .filter((p: any) => individual[p.id])
              .map((p: any) => ({
                publicationId: p.id,
                when: 'SCHEDULE',
                at: resolveScheduleTime(individual[p.id], zone, offsets[p.id]),
                timeZone: zone,
              })),
          }
        : {}),
    });
    const members=await Promise.all(v.members.map(async(m:any)=>({...m,content:await request('/content/'+m.contentItemId+'/revisions/'+m.snapshot.revisionId)})));
    setPreview({ ...v,members, purpose, key: id() });
  }
  async function confirm() {
    await request(
      preview.purpose === 'DISPATCH' ? '/dispatch/confirm' : '/review/confirm',
      'POST',
      { token: preview.token, key: preview.key }
    );
    setPreview(undefined);
    setItem(await request('/content/' + materialId.current));
    setHistory(
      await request('/content/' + materialId.current + '/delivery-history')
    );
  }
  const integration: any = {
    id: account?.integrationId || 'common',
    name: account?.name || 'Общий контент',
    identifier: destination?.platformKey || '',
    picture: account?.picture || '/no-picture.jpg',
    editor: 'normal',
    inBetweenSteps: false,
    additionalSettings: '[]',
    time: [],
  };
  const meta = getProviderSettingsMeta(
      Providers.find((p) => p.identifier === destination?.platformKey)
        ?.component
    ),
    Preview = meta?.CustomPreviewComponent || GeneralPreviewComponent;
  const writable = ['ADMIN', 'SUPERADMIN'].includes(role);
  return (
    <BttyNativeLocale><section className="b-social-page b-stack" data-mobile-pane={mobilePane} data-side-mode={sideMode} data-side-collapsed={sideCollapsed}>
      <h1 className="sr-only">{item ? 'Публикация' : 'Новая публикация'}</h1>
      {topActions && createPortal(<SocialHeaderControls mode={sideMode} collapsed={sideCollapsed}
        onMode={mode=>{setSideMode(mode);setSideCollapsed(false);setMobilePane('preview');setTab('edit');}}
        onCollapse={()=>{setSideCollapsed(value=>!value);setMobilePane('editor');}} />, topActions)}
      <LoadState {...loaded} />
      <LoadState {...accounts} />
      {item?.type === 'ARTICLE' ? (
        <Link href={'/btty/cases/' + item.caseId + '?tab=article'}>
          Открыть редактор статьи
        </Link>
      ) : (
        <>
          <div className="b-detail-tabs b-social-document-tabs">
            <Action
              secondary
              aria-pressed={tab === 'edit'}
              onClick={() => setTab('edit')}
            >
              Редактор
            </Action>
            <Action
              secondary
              aria-pressed={tab === 'delivery' || tab === 'planning'}
              onClick={() => setTab('delivery')}
            >
              Согласование и расписание
            </Action>
            <Action
              secondary
              aria-pressed={tab === 'history'}
              aria-label="История материала"
              onClick={() =>
                void run(async () => {
                  if (materialId.current) {
                    const [delivery, editorial] = await Promise.all([
                      request(
                        '/content/' + materialId.current + '/delivery-history'
                      ),
                      request('/content/' + materialId.current + '/history'),
                    ]);
                    setHistory(delivery);
                    setRevisions(editorial.revisions);
                    setTab('history');
                  }
                }, 'История обновлена')
              }
            >
              История
            </Action>
          </div>
          <div className="b-social-mobile-switch" role="group" aria-label="Рабочая область">
            <button type="button" aria-pressed={mobilePane === 'editor'} onClick={() => setMobilePane('editor')}>Редактор</button>
            <button type="button" aria-pressed={mobilePane === 'preview'} onClick={() => {setMobilePane('preview'); setSideCollapsed(false); setTab('edit');}}>Предпросмотр</button>
          </div>
          {tab === 'edit' && (
                <IntegrationContext.Provider
                  value={{
                    controlledCurrent: destination
                      ? destination.integrationId
                      : 'global',
                    integration,
                    allIntegrations: [integration],
                    date: newDayjs(),
                    value: [{ content: effective.body, image: shownPictures }],
                  }}
                >
            <div className="b-social-columns">
              <SocialVersionTabs destinations={destinations} accounts={accounts.data || []} current={current} onChange={setCurrent} disabled={busy || uploading} />
              <div className="b-social-compose b-home-panel b-stack" id="b-social-version-panel" role="tabpanel" aria-label={destination ? 'Версия: ' + (account?.name || destination.platformKey) : 'Общий контент'}>
                <SocialFormatPicker value={destination?.formatKey || format} account={account} disabled={!writable || busy || uploading} onChange={next => {
                  edit();
                  if (destination) {
                    if (destinations.length === 1) setFormat(next);
                    setDestinations(rows => rows.map(d => d.clientId === destination.clientId ? {...d, formatKey: next} : d));
                  } else {
                    setFormat(next);
                    setDestinations(rows => rows.map(d => d.formatKey === format ? {...d, formatKey: next} : d));
                  }
                }} />
                <Field label="Название материала">
                  <input
                    value={title}
                    readOnly={!writable || busy}
                    maxLength={300}
                    onChange={(e) => {
                      edit();
                      setTitle(e.target.value);
                    }}
                    placeholder="Название для вашего рабочего пространства"
                  />
                </Field>
                <div className="b-social-account-section">
                  <span className="b-social-label">Куда опубликовать</span>
                  <div className="b-social-accounts" role="group" aria-label="Аккаунты">
                    {accounts.data?.length ? accounts.data.map(a => {
                      const chosen = destinations.some(d => d.integrationId === a.integrationId);
                      const supported = supportsSocialFormat(a, format);
                      return <button key={a.integrationId} type="button" className="b-social-account"
                        aria-pressed={chosen} aria-label={'Аккаунт: ' + (a.name || a.platformKey)}
                        title={!supported ? 'Формат недоступен для этого аккаунта' : a.reason || a.name}
                        disabled={!writable || busy || uploading || (!chosen && !supported)}
                        onClick={() => {
                          edit();
                          setDestinations(rows => chosen ? rows.filter(d => d.integrationId !== a.integrationId) : [...rows, {
                            clientId: id(), integrationId: a.integrationId, platformKey: a.platformKey, formatKey: format, overrides: {},
                          }]);
                        }}>
                        <AccountAvatar name={a.name || a.platformKey} picture={a.picture} platform={a.platformKey} />
                        <span>{a.name || a.platformKey}</span>
                        <span className="b-social-account-mark" aria-hidden="true"><BttyIcon name={chosen ? 'close' : 'plus'} /></span>
                      </button>;
                    }) : <p className="b-muted">Можно сохранить черновик без подключённых каналов.</p>}
                    <WriteOnly><Link className="b-social-add-account" href="/btty/channels"><BttyIcon name="plus" />Добавить аккаунт</Link></WriteOnly>
                  </div>
                </div>
                <div className="b-social-version-context">
                  <div><strong>{destination ? 'Версия для аккаунта' : 'Общий контент'}</strong>
                    <p className="b-muted">{destination ? 'Индивидуальные изменения только для этого аккаунта.' : 'Общий текст и медиа для выбранных аккаунтов.'}</p>
                  </div>
                  {destination && <Action secondary disabled={!writable || busy}
                    onClick={() => {
                      edit(); setDestinations(rows => rows.map(d => d.clientId === destination.clientId ? { ...d, overrides: {}, pictures: undefined } : d));
                    }}>Вернуть общий контент</Action>}
                </div>
                <fieldset
                  disabled={!writable || busy}
                  className="b-social-editor"
                >
                  {(!contentId || item) && <SocialNativeEditor
                    compact
                    disableMentions
                  readOnly={!writable || busy}
                    key={current+':'+(item?.id||'new')}
                    active
                    totalPosts={1}
                    value={effective.body || ''}
                    editorType="normal"
                    totalChars={100000}
                    chars={{}}
                    comments={false}
                    selectedIntegration={[]}
                    dummy={false}
                    pictures={shownPictures}
                    allValues={[
                      { content: effective.body, media: shownPictures },
                    ]}
                    onChange={(body) => { if (body !== effective.body) update({ body, format: 'html' }); }}
                    setImages={mediaChange}
                    appendImages={(media) =>
                      mediaChange([...shownPictures, ...media])
                    }
                  />}
                </fieldset>
                {destination && !supportsSocialFormat(account, destination.formatKey) && <p className="b-alert" role="status">Формат «{labels[destination.formatKey]}» недоступен этому аккаунту. Выберите совместимый формат. Черновик можно сохранить.</p>}
                {destination && (account?.status !== 'VERIFIED' || account?.unverifiedFormats?.includes(destination.formatKey)) && <p className="b-muted">Возможности аккаунта требуют проверки; отправка неподтверждённого формата запрещена.</p>}
                {destination && <details className="b-social-settings"><summary>Настройки площадки</summary>
                  <ProviderFields key={current} platform={destination.platformKey} readOnly={!writable || busy} settings={effective.settings} onChange={settings => {
                    if (JSON.stringify(settings) !== JSON.stringify(effective.settings)) update({settings});
                  }}>{null}</ProviderFields>
                </details>}
                <footer className="b-social-savebar">
                  <WriteOnly><Action disabled={busy || uploading} onClick={() => void run(async () => {await save();}, 'Черновик сохранён')}>Сохранить черновик</Action></WriteOnly>
                  <Action secondary onClick={() => setTab('delivery')}>Согласование</Action>
                  <Action secondary onClick={() => {setTab('planning');}}>Планирование</Action>
                  <span className="b-muted">{dirty ? 'Не сохранено' : item ? 'Сохранено' : 'Черновик'}</span>
                </footer>
              </div>
              <aside className="b-social-preview b-stack" id="b-social-right-panel" aria-label={sideMode==='discussion'?'Обсуждение':'Предпросмотр публикации'} data-preview-mode={previewMode}>
                <div className="b-social-preview-content b-stack" hidden={sideMode!=='preview'}>
                <header className="b-social-preview-head"><h2>Предпросмотр</h2>
                  <div role="group" aria-label="Режим предпросмотра">
                    <button type="button" aria-pressed={previewMode === 'mobile'} onClick={() => setPreviewMode('mobile')}>Мобильный</button>
                    <button type="button" aria-pressed={previewMode === 'desktop'} onClick={() => setPreviewMode('desktop')}>Настольный</button>
                  </div>
                </header>
                <p className="b-social-preview-channel">{destination ? (platforms[destination.platformKey] || destination.platformKey) : 'Общий контент'} · {labels[destination?.formatKey || format]}</p>

                    <div className="b-social-preview-frame" data-format={destination?.formatKey || format}>
                      <PreviewForm settings={effective.settings}>
                        <SocialPreview format={destination?.formatKey || format} name={integration.name} platform={integration.identifier} picture={account?.picture} body={effective.body} media={shownPictures}>
                          {effective.body || shownPictures.length ? <Preview /> : <div className="b-social-preview-empty"><BttyIcon name="eye" /><p>Здесь появится ваша публикация</p></div>}
                        </SocialPreview>
                      </PreviewForm>
                    </div>
                </div>
                <section className="b-social-discussion" hidden={sideMode!=='discussion'} aria-label="Обсуждение материала">
                  <h2>Обсуждение</h2>
                  <p className="b-muted">Пока нет сообщений.</p>
                </section>
              </aside>
            </div>
            </IntegrationContext.Provider>
          )}
          {(tab === 'delivery' || tab === 'planning') && (
            <div className="b-social-delivery b-stack">
              <section className="b-home-panel b-stack b-social-review" hidden={tab === 'planning'} aria-label="Согласование">
              <h2>Согласование</h2>
              <p className="b-muted">
                Реальные отправки заблокированы. Согласование привязано к
                сохранённой редакции, аккаунту, настройкам и файлам.
              </p>
              {!item && <p>Сначала сохраните черновик.</p>}
              {item && <p className="b-muted">{selected.length ? 'Выбрано: ' + selected.length : 'Без выделения — все подходящие публикации материала.'}{dirty ? ' Сначала сохраните изменения.' : ''}</p>}
              {pubs.map((p: any) => (
                <div className="b-social-plan" key={p.id}>
                  <label className="b-checkbox">
                    <input
                      type="checkbox"
                      checked={selected.includes(p.id)}
                      onChange={(e) =>
                        setSelected((rows) =>
                          e.target.checked
                            ? [...rows, p.id]
                            : rows.filter((x) => x !== p.id)
                        )
                      }
                    />
                    {accounts.data?.find(
                      (a) => a.integrationId === p.integrationId
                    )?.name || p.platformKey}{' '}
                    · {labels[p.formatKey]} ·{' '}
                    {reviewLabels[p.editorialStatus] || p.editorialStatus}
                  </label>

                </div>
              ))}
              <WriteOnly>
                <div className="b-actions">
                  <Action
                    secondary
                    disabled={busy || dirty || !pubs.length}
                    onClick={() =>
                      void run(
                        () => prepare('SUBMIT'),
                        'Просмотр согласования подготовлен'
                      )
                    }
                  >
                    На согласование
                  </Action>
                  <Action
                    secondary
                    disabled={busy || dirty || !pubs.length}
                    onClick={() =>
                      void run(
                        () => prepare('APPROVE'),
                        'Просмотр согласования подготовлен'
                      )
                    }
                  >
                    Согласовать
                  </Action>
                  <Action
                    secondary
                    disabled={busy || dirty || !pubs.length}
                    onClick={() => void run(() => prepare('RETURN'))}
                  >
                    Вернуть
                  </Action>
                  <Action
                    secondary
                    disabled={busy || dirty || !pubs.length}
                    onClick={() => void run(() => prepare('REVOKE'))}
                  >
                    Отозвать согласование
                  </Action>
                </div>
              </WriteOnly>
              </section>
              <section className="b-home-panel b-stack b-social-planning" id="b-social-planning" aria-label="Планирование тестовых публикаций">
                <h2>Планирование</h2>
                <p className="b-muted">Только тестовая отправка. {selected.length ? 'Выбрано аккаунтов: ' + selected.length : 'Все подходящие аккаунты материала'}. Для отправки требуется действующее согласование.</p>
                <WriteOnly>
                <div className="b-social-schedule">
                  <Field label="Отправить тест">
                    <select
                      value={when}
                      onChange={(e) => {
                        setPreview(undefined);
                        setWhen(e.target.value);
                      }}
                    >
                      <option value="NOW">Сейчас</option>
                      <option value="SCHEDULE">По расписанию</option>
                    </select>
                  </Field>
                  {when === 'SCHEDULE' && (
                    <Field label="Общее время">
                      <ScheduleTime
                        value={at}
                        zone={zone}
                        resolved={offsets.common}
                        onChange={(wall, iso) => {
                          setPreview(undefined);
                          setAt(wall);
                          setOffsets((v) => ({ ...v, common: iso || '' }));
                        }}
                      />
                    </Field>
                  )}
                  <Field label="Часовой пояс">
                    <input
                      list="social-zones"
                      value={zone}
                      onChange={(e) => {
                        setPreview(undefined);
                        setZone(e.target.value);
                      }}
                    />
                    <datalist id="social-zones">
                      {timeZones.map((z) => (
                        <option key={z} value={z} />
                      ))}
                    </datalist>
                  </Field>
                </div>
                <details className="b-social-individual-times">
                  <summary>Индивидуальное время для аккаунтов</summary>
                  <div className="b-stack">
                    {pubs.filter((p: any) => !selected.length || selected.includes(p.id)).map((p: any) => (
                      <div className="b-social-plan" key={p.id}>
                        <span>{accounts.data?.find(a => a.integrationId === p.integrationId)?.name || p.platformKey}</span>
                        <Field label="Индивидуальное время (необязательно)">
                          <ScheduleTime value={individual[p.id] || ''} zone={zone} resolved={offsets[p.id]}
                            onChange={(wall, iso) => {
                              setPreview(undefined); setIndividual(v => ({ ...v, [p.id]: wall }));
                              setOffsets(v => ({ ...v, [p.id]: iso || '' }));
                            }} />
                        </Field>
                      </div>
                    ))}
                  </div>
                </details>
                <Action
                  disabled={busy || dirty || !pubs.length}
                  onClick={() =>
                    void run(
                      () => prepare('DISPATCH'),
                      'Просмотр тестовой отправки подготовлен'
                    )
                  }
                >
                  Подготовить тестовую отправку
                </Action>
              </WriteOnly>
              </section>
            </div>
          )}
          {tab === 'history' && (
            <div className="b-home-panel b-stack">
              <h2>История материала</h2>
              {revisions.map((r: any) => (
                <div key={r.id} className="b-row">
                  <span>
                    Редакция {r.number} · {dateText(r.createdAt)} · {r.origin}
                  </span>
                  <WriteOnly>
                    <Action
                      secondary
                      disabled={busy || dirty}
                      onClick={() =>
                        void run(async () => {
                          await write(
                            '/content/' + item.id + '/restore',
                            'POST',
                            {
                              expectedVersion: item.version,
                              publicationId: r.publicationId,
                              revisionNumber: r.number,
                            }
                          );
                          window.location.assign('/btty/content/' + item.id);
                        }, 'Создана новая редакция из истории')
                      }
                    >
                      Восстановить
                    </Action>
                  </WriteOnly>
                </div>
              ))}
              {history?.approvals?.map((a: any) => (
                <p key={a.id}>
                  Согласована редакция {a.revision.number} ·{' '}
                  {dateText(a.createdAt)}
                </p>
              ))}
              {history?.commands?.map((c: any) => (
                <div key={c.id}>
                  <strong>
                    {c.status === 'UNKNOWN'
                      ? 'UNKNOWN · требуется проверка результата'
                      : c.status === 'SENT'
                      ? 'TEST · тест выполнен'
                      : c.status}
                  </strong>
                  <p>
                    {dateText(c.scheduledAt)} · {c.timeZone} ·{' '}
                    {c.errorCode || ''}
                  </p>
                  <Link href="/btty/calendar">Открыть календарь</Link>
                </div>
              ))}
              {!history?.commands?.length && (
                <p className="b-muted">Команд отправки пока нет.</p>
              )}
              <Action
                secondary
                disabled={busy || dirty || !item}
                onClick={() =>
                  void run(async () => {
                    const copy = await write(
                      '/content/' + item.id + '/duplicate',
                      'POST',
                      { expectedVersion: item.version }
                    );
                    router.push('/btty/content/' + copy.id);
                    router.refresh();
                  }, 'Создана копия без прежних согласований и отправок')
                }
              >
                Дублировать материал
              </Action>
            </div>
          )}
        </>
      )}
      {preview && (
        <Dialog
          title={
            preview.purpose === 'DISPATCH'
              ? 'Подтвердить тестовую отправку'
              : 'Подтвердить действие'
          }
          busy={busy}
          close={() => setPreview(undefined)}
        >
          <div className="b-a-dialog-body b-stack">
            {preview.members?.map((m: any) => (
              <div key={m.publicationId}>
                {accounts.data?.find(
                  (a) => a.integrationId === m.snapshot?.integrationId
                )?.name || m.snapshot?.platform}{' '}
                · редакция {m.version}
                {m.content?.body && (
                  <p>
                    {m.content.body
                      .replace(/<[^>]*>/g, '')
                      .slice(0, 200)}
                  </p>
                )}
              </div>
            ))}
            {preview.excluded?.filter((e:any)=>e.reason!=='COMMON_NOT_DELIVERABLE').map((e: any) => (
              <p key={e.publicationId} className="b-muted">
                Исключено: {e.reason}
              </p>
            ))}
            {preview.plans?.map((p: any) => (
              <p key={p.publicationId}>
                {p.when === 'NOW' ? 'Сейчас' : dateText(p.at)} · {p.timeZone}
              </p>
            ))}
            <Action
              disabled={busy}
              onClick={() => void run(confirm, 'Действие записано в историю')}
            >
              Подтвердить
              {preview.purpose === 'DISPATCH' ? ' тестовую отправку' : ''}
            </Action>
          </div>
        </Dialog>
      )}
    </section></BttyNativeLocale>
  );
}
