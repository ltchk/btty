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
import { stripHtmlValidation } from '@gitroom/helpers/utils/strip.html.validation';
import { countLength } from '@gitroom/helpers/utils/count.length';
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
import { defaultZone, timeZones } from './time';
import { ScheduleTime, resolveScheduleTime } from './schedule-time';
import { useUnsaved } from './unsaved';
import './home.css';
import './content-editor.css';
import { AccountAvatar } from './account-avatar';
import { socialSelectionExtensions, renderSocialSelectionToolbar } from './social-selection-toolbar';
import { BttyIcon } from './icons';
import { BttyNativeLocale } from './native-locale';
import { SocialVersionTabs, SocialFormatPicker, SocialPreview, supportsSocialFormat, sameSocialMedia, independentSocialContent, SocialActionMenu, SocialNotice } from './social-workspace';
import { SocialHeaderControls } from './social-header';
import { SocialLinkControl, SocialLinkCard } from './social-link-preview';
import { TelegramPreview } from './telegram-preview';
import { RichPreview } from './content';
import { formatSocialPost } from '@gitroom/helpers/utils/social-post-format';
import { VideoOrImage } from '@gitroom/react/helpers/video.or.image';
import { MaxPreview } from './max-preview';
import { VkPreview } from './vk-preview';
import { InstagramFeedPreview } from './instagram-preview';
import { ThreadsPreview } from './threads-preview';
import { YoutubeFeedPreview, YoutubeShortsPreview, youtubeMediaIssues } from './youtube-preview';
import { OdnoklassnikiPreview } from './odnoklassniki-preview';
import { TiktokPreview } from './tiktok-preview';
import { StoryPreview } from './story-preview';
import {SocialBlockEditor} from './social-block-editor';
import {SocialPlatformSettings,hasSocialPlatformSettings,showsSocialPlatformSettings,socialPlatformDefaults} from './social-platform-settings';
import {SocialUploadProgress} from './social-upload-progress';
import {useSocialMediaSizes,telegramStoryIssues,StoryUploadBar} from './social-media-presentation';
import { SocialPreviewColumns } from './social-preview-columns';
import {socialTextLimit,socialTextInfo,socialTextCounterRange} from './social-text-limits';
import {SocialTextBudgetContext,SocialTextCounter,SocialTextLimitMessages,SocialTextWarning} from './social-text-limit-preview';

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
    [editorSession, setEditorSession] = useState(0),
    [settingsOpen, setSettingsOpen] = useState(true),
    [dirty, setDirty] = useState(false),
    [selected, setSelected] = useState<string[]>([]),
    [zone] = useState(defaultZone),
    [offsets, setOffsets] = useState<Record<string, string>>({}),
    [individual, setIndividual] = useState<Record<string, string>>({}),
    [accountZones, setAccountZones] = useState<Record<string,string>>({}),
    [preview, setPreview] = useState<any>(),
    [history, setHistory] = useState<any>(),
    [revisions, setRevisions] = useState<any[]>([]),
    [tab, setTab] = useState('edit'),
    [previewMode, setPreviewMode] = useState<'mobile' | 'desktop'>('mobile'),
    [mobilePane, setMobilePane] = useState('editor'),
    [sideMode, setSideMode] = useState<'preview'|'discussion'>('preview'),
    [sideCollapsed, setSideCollapsed] = useState(false),
    [topActions, setTopActions] = useState<HTMLElement | null>(null);
  useEffect(() => {
    setTopActions(document.getElementById('b-social-top-actions'));
    if (window.matchMedia?.('(max-width:820px)').matches) setSideCollapsed(true);
  }, []);
  const blockFlushRef=useRef<(()=>void)|undefined>(undefined);
  const blockSnapshot=useRef<{clientId:string;body:string}>(undefined);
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
    blockSnapshot.current=undefined;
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
          overrides: independentSocialContent({
            ...p.content,
            settings: {...p.content.settings,...p.deliveryConfig?.providerSettings},
          }),
          pictures: (p.content.media || []).map((m: any) => ({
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
    if (!destinations.some(d => d.clientId === current)) {
      const next = destinations[0]?.clientId || 'common';
      if (next !== current) {setCurrent(next);setEditorSession(value=>value+1);}
    }
  }, [destinations]);
  const edit = () => {
    setDirty(true);
    setPreview(undefined);
  };
  const destination = destinations.find((d) => d.clientId === current),
    account = accounts.data?.find(
      (a) => a.integrationId === destination?.integrationId
    ),
    effective = destination ? { ...empty, ...destination.overrides } : common,
    shownPictures = destination ? destination.pictures || [] : pictures;
  const activeFormat = destination?.formatKey || format;
  const mediaSizes=useSocialMediaSizes([...pictures,...destinations.flatMap(d=>d.pictures || [])]);
  const mediaWarnings=destinations.flatMap(d=>{
    const issues=d.platformKey==='telegram'&&d.formatKey==='story'?telegramStoryIssues(d.pictures || [],mediaSizes):d.platformKey==='youtube'?youtubeMediaIssues(d.pictures || [],d.formatKey):[];
    return issues.map((issue,i)=>({...issue,integrationId:d.integrationId,clientId:d.clientId+'-'+i,noticeId:'b-social-media-warning-'+d.integrationId+'-'+i}));
  });
  const thumbnailRatios=Object.fromEntries(Object.entries(mediaSizes).map(([path,size])=>[path,size.width/size.height]));
  const formatWarnings = destinations.flatMap(d=>{
    if(['ok','odnoklassniki'].includes(d.platformKey)&&d.formatKey==='short_video'){
      const targetAccount=accounts.data?.find(a=>a.integrationId===d.integrationId);
      return [{...d,account:targetAccount,message:'Аккаунт «'+(targetAccount?.name || 'Одноклассники')+'» не поддерживает Reels/Shorts/Clips.'}];
    }
    if(d.formatKey==='story'){
      if(!['tiktok','tiktok-business'].includes(d.platformKey))return [];
      const targetAccount=accounts.data?.find(a=>a.integrationId===d.integrationId);
      return [{...d,account:targetAccount,message:'Аккаунт '+(targetAccount?.name || 'TikTok')+' не поддерживает Story.'}];
    }
    const targetAccount=accounts.data?.find(a=>a.integrationId===d.integrationId);
    return supportsSocialFormat(targetAccount,d.formatKey) ? [] : [{...d,account:targetAccount,
      message:'Аккаунт «'+(targetAccount?.name || d.platformKey)+'» не поддерживает формат «'+(labels[d.formatKey] || d.formatKey)+'».'}];
  });
  const plainText = stripHtmlValidation('normal',effective.body || '',true);
  const textLength = countLength(destination?.platformKey || '',plainText);
  const limitFor=(d:Destination)=>socialTextLimit(d.platformKey,d.formatKey,(d.pictures||[]).length,getProviderSettingsMeta(Providers.find(p=>p.identifier===d.platformKey)?.component)?.maximumCharacters);
  const activeTextInfo=socialTextInfo(effective.body||'',effective.format||'html',destination?.platformKey||'',destination?limitFor(destination):undefined);
  const counterRange=socialTextCounterRange(effective.body||'',effective.format||'html',destinations.map(d=>({body:d.overrides.body||'',format:d.overrides.format||'html',platform:d.platformKey})));
  const textWarningsFor=(contentFor:(d:Destination)=>Partial<Content>):SocialTextWarning[]=>destinations.flatMap(d=>{
    const content=contentFor(d);
    const info=socialTextInfo(content.body||'',content.format||'html',d.platformKey,limitFor(d));
    if(!info.excess||info.limit===undefined)return [];
    const label=({max:'Max',threads:'Threads',youtube:'YouTube','instagram-standalone':'Instagram','tiktok-business':'TikTok',vkontakte:'ВКонтакте',odnoklassniki:'Одноклассники'} as Record<string,string>)[d.platformKey]||platforms[d.platformKey]||d.platformKey;
    return [{clientId:d.clientId,integrationId:d.integrationId,platform:d.platformKey,label,accountName:accounts.data?.find(a=>a.integrationId===d.integrationId)?.name||label,count:info.count,limit:info.limit,excess:info.excess,noticeId:'b-social-text-warning-'+d.integrationId,message:'Вы превысили максимальную длину текста для '+label+'. Лишних символов — '+info.excess+'.'}];
  });
  const textWarnings=textWarningsFor(d=>d.overrides);
  // The inline guide and visible footer measure the open text. Account badges
  // retain their own version's errors without changing another account's body.
  const annotationWarnings=textWarningsFor(()=>effective);
  const update = (patch: Partial<Content>) => {
    edit();
    if (destination)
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
    if (destination)
      setDestinations((rows) =>
        rows.map((d) => (d.clientId === destination.clientId ? { ...d, pictures: media } : d))
      );
    else setPictures(media);
  };
  const toggleAccount = (a: any) => {
    blockFlushRef.current?.();
    const activeContent=blockSnapshot.current?.clientId===current?{...effective,body:blockSnapshot.current.body,format:'html'}:effective;
    const existing = destinations.find(d => d.integrationId === a.integrationId);
    edit();
    if (existing) {
      if (destinations.length === 1) {
        setCommon(independentSocialContent(activeContent));
        setPictures(JSON.parse(JSON.stringify(shownPictures)));
        setFormat(activeFormat);
      }
      if (current === existing.clientId) {
        const next=destinations.find(d=>d.clientId!==existing.clientId)?.clientId || 'common';
        setCurrent(next);
        // The last recipient becomes the identical unassigned buffer. Keep
        // Tiptap mounted instead of blanking its DOM for two successive keys.
        if(destinations.length>1)setEditorSession(value=>value+1);
      }
      setDestinations(rows => rows.filter(d => d.clientId !== existing.clientId));
      return;
    }
    const clientId = id();
    const ownFormat = activeFormat;
    const content = independentSocialContent({...activeContent,settings:socialPlatformDefaults(a.platformKey)});
    const media = JSON.parse(JSON.stringify(shownPictures));
    setDestinations(rows => [...rows,{clientId,integrationId:a.integrationId,platformKey:a.platformKey,formatKey:ownFormat,overrides:content,pictures:media}]);
    setCurrent(clientId);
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
    blockFlushRef.current?.();
    const snapshot=blockSnapshot.current;
    const currentBody=snapshot?.clientId===current?snapshot.body:effective.body;
    const saveCommon=!destination&&snapshot?.clientId==='common'?{...common,body:snapshot.body,format:'html'}:common;
    const saveDestinations=destinations.map(d=>snapshot?.clientId===d.clientId?{...d,overrides:{...d.overrides,body:snapshot.body,format:'html'}}:d);
    if(uploading)throw new Error('Дождитесь окончания загрузки файлов.');
    if(formatWarnings.length) throw new Error(formatWarnings.map(w=>w.message).join(' ')+' Выберите поддерживаемый формат или снимите выбор этого аккаунта, чтобы сохранить материал.');
    const materialTitle = title.trim() || stripHtmlValidation('normal', currentBody, true).replace(/\s+/g,' ').trim().slice(0,120) || 'Публикация';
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
        { type: 'SOCIAL', format, title: materialTitle },
        createKey.current
      );
      owner = created.id;
      materialId.current = owner;
    }
    const media = await freeze(owner!, pictures);
    const bound: {clientId:string;platformKey:string;formatKey:string;integrationId:string|null;overrides:any}[] = [];
    for (const d of saveDestinations) {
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
      title: materialTitle,
      format,
      common: { ...saveCommon, media },
      destinations: bound,
    });
    const fresh = await request('/content/' + owner);
    setItem(fresh);
    setTitle(materialTitle);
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
    const schedule = {when:'NOW',timeZone:zone};
    const v = await request('/review/preview', 'POST', {
      purpose,
      selection: selected.length
        ? { kind: 'SELECTED', publicationIds: selected }
        : { kind: 'ALL_CURRENT_CONTENT', contentItemId: fresh.id },
      ...(purpose === 'DISPATCH'
        ? {
            schedule,
            plans: chosen.filter((p:any)=>individual[p.id]).map((p:any)=>({
              publicationId:p.id,when:'SCHEDULE',at:resolveScheduleTime(individual[p.id],accountZones[p.id] || zone,offsets[p.id]),timeZone:accountZones[p.id] || zone,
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
    name: account?.name || 'Публикация',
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
  const telegramPreview = destination?.platformKey==='telegram' && activeFormat!=='story';
  const wordpressPreview = destination?.platformKey==='wordpress' && activeFormat==='post'
    ? formatSocialPost(effective.body||'',effective.format||'html','wordpress') : null;
  const maxPreview = destination?.platformKey==='max' && activeFormat==='post';
  const vkPreview = destination?.platformKey==='vk' && activeFormat==='post';
  const instagramPreview = ['instagram','instagram-standalone'].includes(destination?.platformKey || '') && activeFormat!=='story';
  const threadsPreview = destination?.platformKey==='threads' && activeFormat==='post';
  const youtubePreview = destination?.platformKey==='youtube';
  const tiktokPreview = ['tiktok','tiktok-business'].includes(destination?.platformKey || '');
  const okPreview = ['ok','odnoklassniki'].includes(destination?.platformKey || '');
  const storyPreview = activeFormat==='story' && ['instagram','instagram-standalone','vk','telegram'].includes(destination?.platformKey || '');
  const writable = ['ADMIN', 'SUPERADMIN'].includes(role);
  return (
    <BttyNativeLocale><section onClickCapture={()=>blockFlushRef.current?.()} onPointerDownCapture={()=>blockFlushRef.current?.()} onKeyDownCapture={()=>blockFlushRef.current?.()} className="b-social-page b-stack" data-mobile-pane={mobilePane} data-side-mode={sideMode} data-side-collapsed={sideCollapsed}>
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
            <SocialPreviewColumns empty={destinations.length === 0} collapsed={sideCollapsed}>
              <div className="b-social-edit-area">
              <SocialVersionTabs destinations={destinations} accounts={accounts.data || []} current={current} onChange={value=>{blockFlushRef.current?.();setCurrent(value);setEditorSession(session=>session+1);}} disabled={busy || uploading} />
              <div className="b-social-compose-stack">
              <div className="b-social-compose b-home-panel b-stack" id="b-social-version-panel" role="tabpanel" aria-label={destination ? 'Версия: ' + (account?.name || destination.platformKey) : 'Публикация'}>
                <SocialFormatPicker value={destination?.formatKey || format} account={account} disabled={!writable || busy || uploading} onChange={next => {
                  edit();
                  if (destination) {
                    setDestinations(rows => rows.map(d => d.clientId === destination.clientId ? {...d, formatKey: next} : d));
                  } else {
                    setFormat(next);
                  }
                }} />
                <div className="b-social-account-section">
                  <div className="b-social-accounts" role="group" aria-label="Аккаунты">
                    {accounts.data?.length ? accounts.data.map(a => {
                      const chosen = destinations.some(d => d.integrationId === a.integrationId);
                      const formatWarning=formatWarnings.find(w=>w.integrationId===a.integrationId);
                      const mediaWarning=mediaWarnings.find(w=>w.integrationId===a.integrationId);
                      const textWarning=textWarnings.find(w=>w.integrationId===a.integrationId);
                      const warning=formatWarning || mediaWarning || textWarning;
                      return <button key={a.integrationId} type="button" className="b-social-account"
                        aria-pressed={chosen} aria-label={'Аккаунт: ' + (a.name || a.platformKey)}
                        title={warning?.message || a.name}
                        aria-describedby={[formatWarning&&'b-social-format-warning-'+a.integrationId,mediaWarning?.noticeId,textWarning?.noticeId].filter(Boolean).join(' ')||undefined}
                        disabled={!writable || busy || uploading}
                        onClick={() => toggleAccount(a)}>
                        <AccountAvatar name={a.name || a.platformKey} picture={a.picture} platform={a.platformKey} warning={warning?.message} />
                        <span>{a.name || a.platformKey}</span>
                        <span className="b-social-account-mark" aria-hidden="true">{chosen && <svg viewBox="0 0 16 16"><path d="m4 8 3 3 5-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>
                      </button>;
                    }) : null}
                    <WriteOnly><Link className="b-social-add-account" href="/btty/channels" aria-label="Добавить аккаунт" title="Добавить аккаунт"><BttyIcon name="plus" /></Link></WriteOnly>
                  </div>
                  {textWarnings.map(w=><span key={w.integrationId} className="sr-only" id={w.noticeId}>{w.message}</span>)}
                </div>
                {destination?.platformKey==='youtube'&&activeFormat!=='story'&&<label className="b-youtube-editor-title"><span>Заголовок</span><input aria-label="Заголовок видео YouTube" placeholder=" " maxLength={100} value={typeof effective.settings?.title==='string'?effective.settings.title:''} disabled={!writable||busy||uploading} onChange={event=>update({settings:{...effective.settings,type:effective.settings?.type||'public',title:event.target.value}})}/></label>}
                <fieldset
                  disabled={!writable || busy}
                  className="b-social-editor"
                >
                  {(!contentId || item) && <SocialNativeEditor
                    informationOverride={<SocialTextCounter {...activeTextInfo} range={counterRange}/>}
                    textEditor={({onFiles,registerCommands})=><SocialBlockEditor registerCommands={registerCommands} value={effective.body||''} limitWarnings={annotationWarnings} readOnly={!writable||busy} onFiles={onFiles} flushRef={blockFlushRef} onChange={body=>{blockSnapshot.current={clientId:current,body};if(body!==effective.body)update({body,format:'html'});}}/>}
                    extraTools={destinations.some(showsSocialPlatformSettings)?<button type="button" className="b-social-settings-toggle" aria-label="Настройки публикации" aria-expanded={settingsOpen} onClick={()=>setSettingsOpen(value=>!value)}><BttyIcon name="settings"/></button>:null}
                    selectionExtensions={socialSelectionExtensions}
                    selectionToolbar={renderSocialSelectionToolbar}
                    compact
                    thumbnailRatios={thumbnailRatios}
                    uploadProgress={uppy=><SocialUploadProgress uppy={uppy}/>}
                    mediaActions={activeFormat==='story' ? controls=><StoryUploadBar {...controls} disabled={!writable || busy || uploading}/> : undefined}
                    disableMentions
                  readOnly={!writable || busy}
                    key={editorSession+':'+(item?.id||'new')}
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
                {settingsOpen && <SocialPlatformSettings targets={destinations.map(d=>({platformKey:d.platformKey,formatKey:d.formatKey,settings:d.overrides?.settings}))} disabled={!writable || busy || uploading} onClose={()=>setSettingsOpen(false)} onChange={(key,platforms,value)=>{
                  if(!writable || busy || uploading)return;
                  edit();
                  setDestinations(rows=>rows.map(d=>platforms.includes(d.platformKey)&&showsSocialPlatformSettings(d)?{...d,overrides:{...d.overrides,settings:{...socialPlatformDefaults(d.platformKey),...d.overrides?.settings,[key]:value}}}:d));
                }}/>}
                {destination && !hasSocialPlatformSettings(destination.platformKey) && destination.platformKey!=='max' && !okPreview && <details className="b-social-settings"><summary>Настройки площадки</summary>
                  <ProviderFields key={current} platform={destination.platformKey} readOnly={!writable || busy} settings={effective.settings} onChange={settings => {
                    const merged={...settings,...(effective.settings?.bttyLinkPreview ? {bttyLinkPreview:effective.settings.bttyLinkPreview} : {})};
                    if (JSON.stringify(merged) !== JSON.stringify(effective.settings)) update({settings:merged});
                  }}>{null}</ProviderFields>
                </details>}
                <SocialLinkControl body={activeFormat==='story'?'':effective.body || ''} settings={effective.settings} disabled={!writable || busy || uploading} onChange={settings=>update({settings})}/>
                <div className="b-social-notices">
                  {!destinations.length&&<SocialNotice tone="danger">Пожалуйста, выберите аккаунты для публикации.</SocialNotice>}
                  <SocialTextLimitMessages warnings={annotationWarnings.map(w=>({...w,noticeId:'b-social-editor-text-warning-'+w.integrationId}))}/>
                  {mediaWarnings.map(w=><SocialNotice key={w.clientId} id={w.noticeId} tone={w.tone}>{w.message}</SocialNotice>)}
                  {destination && activeFormat!=='story' && !plainText.trim() && !shownPictures.length && <SocialNotice help="Введите текст в редакторе или добавьте фото/видео через кнопку медиатеки. Пустой черновик можно сохранить; перед согласованием нужен контент.">
                    Добавьте текст или медиа перед согласованием.
                  </SocialNotice>}
                  {textLength > 100000 && <SocialNotice help="Сократите текст до лимита редактора. Возможности конкретного аккаунта дополнительно проверяются сервером при согласовании.">
                    Текст превышает лимит редактора: {textLength} / 100000.
                  </SocialNotice>}
                  {formatWarnings.map(warning=><SocialNotice key={warning.clientId} id={'b-social-format-warning-'+warning.integrationId}
                    help="Выберите поддерживаемый тип во вкладке этого аккаунта или снимите аккаунт с публикации. Выбранный тип автоматически не меняется. Сервер не сохраняет материал с неподдерживаемым форматом у привязанного аккаунта; черновик без аккаунтов можно сохранить.">
                    {warning.message}
                  </SocialNotice>)}
                </div>
              </div>
                <footer className="b-social-savebar">
                  <div className="b-social-draft-group b-social-split-action">
                    <WriteOnly><button type="button" className="b-social-cta b-social-draft-cta" disabled={busy || uploading} onClick={() => void run(async () => {await save();}, 'Черновик сохранён')}>В черновик</button></WriteOnly>
                    <SocialActionMenu label="Действия с черновиком">
                      <button type="button" role="menuitem" disabled={busy || !item} onClick={() => void run(async () => {
                        const [delivery,editorial] = await Promise.all([request('/content/'+materialId.current+'/delivery-history'),request('/content/'+materialId.current+'/history')]);
                        setHistory(delivery);setRevisions(editorial.revisions);setTab('history');
                      })}><BttyIcon name="history" />История</button>
                    </SocialActionMenu>
                  </div>
                  <div className="b-social-publish-actions">
                    <button type="button" className="b-social-cta" disabled={busy || uploading} onClick={() => setTab('planning')}>Выбор даты</button>
                    <WriteOnly><div className="b-social-split-action b-social-approve-group">
                      <button type="button" className="b-social-cta" disabled={busy || uploading} onClick={() => setTab('delivery')}>Согласовать</button>
                      <SocialActionMenu label="Действия согласования">
                        <button type="button" role="menuitem" disabled={busy || uploading} onClick={()=>setTab('delivery')}><BttyIcon name="review" />Согласование</button>
                        {[
                          {purpose:'SUBMIT',label:'Отправить на согласование'},
                          {purpose:'APPROVE',label:'Согласовать'},
                          {purpose:'RETURN',label:'Вернуть на доработку'},
                          {purpose:'REVOKE',label:'Отозвать согласование'},
                        ].map(action=><button type="button" role="menuitem" key={action.purpose} disabled={busy || uploading || dirty || !pubs.length}
                          title={dirty || !item ? 'Сначала сохраните черновик' : undefined}
                          onClick={()=>void run(()=>prepare(action.purpose))}>{action.label}</button>)}
                      </SocialActionMenu>
                    </div></WriteOnly>
                  </div>
                  <span className="sr-only" role="status">{dirty ? 'Не сохранено' : item ? 'Сохранено' : 'Черновик'}</span>
                </footer>
              </div>
              </div>
              <aside className="b-social-preview b-stack" id="b-social-right-panel" aria-label={sideMode==='discussion'?'Обсуждение':'Предпросмотр публикации'} data-preview-mode={previewMode} data-telegram={telegramPreview || undefined} data-max={maxPreview || undefined} data-vk={vkPreview || undefined} data-instagram={instagramPreview || undefined} data-threads={threadsPreview || undefined} data-youtube={youtubePreview || undefined} data-tiktok={tiktokPreview || undefined} data-ok={okPreview || undefined} data-story={storyPreview ? destination?.platformKey : undefined}>
                <div className="b-social-preview-content b-stack" hidden={sideMode!=='preview'}>
                <header className="b-social-preview-head"><h2>Предпросмотр</h2>
                  <div role="group" aria-label="Режим предпросмотра">
                    <button type="button" aria-pressed={previewMode === 'mobile'} onClick={() => setPreviewMode('mobile')}>Мобильный</button>
                    <button type="button" aria-pressed={previewMode === 'desktop'} onClick={() => setPreviewMode('desktop')}>Настольный</button>
                  </div>
                </header>
                <p className="b-social-preview-channel" hidden={!destination || telegramPreview || maxPreview || vkPreview || instagramPreview || threadsPreview || youtubePreview || tiktokPreview || okPreview || storyPreview}>{destination ? (platforms[destination.platformKey] || destination.platformKey) : 'Публикация'} · {labels[destination?.formatKey || format]}</p>

                    {destination && <div className="b-social-preview-frame" data-format={destination?.formatKey || format}>
                      <SocialTextBudgetContext.Provider value={{platform:destination.platformKey,limit:activeTextInfo.limit}}>
                      {wordpressPreview ? <div className="b-social-wordpress">
                        {shownPictures.map(media=><VideoOrImage key={media.id} src={media.path} autoplay={false}/>)}
                        <RichPreview body={wordpressPreview.message} format={wordpressPreview.format}/>
                      </div> : okPreview ? <OdnoklassnikiPreview key={current+shownPictures.map(m=>m.id || m.path).join('|')} name={integration.name} picture={account?.picture} body={effective.body || ''} format={effective.format} formatKey={activeFormat} media={shownPictures} settings={effective.settings} timestamp={item?.createdAt}/> : tiktokPreview ? <TiktokPreview name={integration.name} picture={account?.picture} body={effective.body || ''} format={effective.format} media={shownPictures}/> : storyPreview ? <StoryPreview key={current+shownPictures.map(m=>m.id || m.path).join('|')} platform={destination!.platformKey} name={integration.name} picture={account?.picture} body={effective.body || ''} format={effective.format} media={shownPictures} timestamp={item?.createdAt}/> : youtubePreview && activeFormat==='short_video' ? <YoutubeShortsPreview name={integration.name} picture={account?.picture} title={effective.settings?.title} body={effective.body || ''} format={effective.format} media={shownPictures}/> : youtubePreview ? <YoutubeFeedPreview name={integration.name} picture={account?.picture} title={effective.settings?.title} body={effective.body || ''} format={effective.format} media={shownPictures}/> : threadsPreview ? <ThreadsPreview name={integration.name} picture={account?.picture} body={effective.body || ''} format={effective.format} media={shownPictures}/> : instagramPreview ? <InstagramFeedPreview name={integration.name} picture={account?.picture} body={effective.body || ''} format={effective.format} media={shownPictures} timestamp={item?.createdAt}/> : vkPreview ? <VkPreview name={integration.name} picture={account?.picture} body={effective.body || ''} format={effective.format} media={shownPictures} settings={effective.settings} timestamp={item?.createdAt}/> : maxPreview ? <MaxPreview body={effective.body || ''} format={effective.format} media={shownPictures}/> : telegramPreview ? <TelegramPreview name={integration.name} body={effective.body || ''} format={effective.format} media={shownPictures} settings={effective.settings} timestamp={item?.createdAt} device={previewMode}/> : <PreviewForm settings={effective.settings}>
                        <SocialPreview format={destination?.formatKey || format} name={integration.name} platform={integration.identifier} picture={account?.picture} body={effective.body} media={shownPictures}>
                          {effective.body || shownPictures.length ? <Preview maximumCharacters={activeTextInfo.limit||100000}/> : <div className="b-social-preview-empty"><BttyIcon name="eye" /><p>Здесь появится ваша публикация</p></div>}
                        </SocialPreview>
                        {!shownPictures.length && activeFormat==='post' && (!destination || destination.platformKey==='telegram') && <SocialLinkCard body={effective.body || ''} settings={effective.settings}/>}
                      </PreviewForm>}
                      </SocialTextBudgetContext.Provider>
                    </div>}
                </div>
                <section className="b-social-discussion" hidden={sideMode!=='discussion'} aria-label="Обсуждение материала">
                  <h2>Обсуждение</h2>
                  <p className="b-muted">Пока нет сообщений.</p>
                </section>
              </aside>
            </SocialPreviewColumns>
            </IntegrationContext.Provider>
          )}
          {(tab === 'delivery' || tab === 'planning') && (
            <div className="b-social-delivery b-stack">
              <Action secondary onClick={()=>setTab('edit')}>Вернуться к публикации</Action>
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
                <div className="b-social-account-times b-stack">
                  {pubs.filter((p:any)=>!selected.length || selected.includes(p.id)).map((p:any)=><section className="b-social-plan b-stack" key={p.id}>
                    <strong>{accounts.data?.find(a=>a.integrationId===p.integrationId)?.name || p.platformKey}</strong>
                    <Field label="Дата и время (пусто — сейчас)"><ScheduleTime value={individual[p.id] || ''} zone={accountZones[p.id] || zone} resolved={offsets[p.id]}
                      onChange={(wall,iso)=>{setPreview(undefined);setIndividual(v=>({...v,[p.id]:wall}));setOffsets(v=>({...v,[p.id]:iso || ''}));}} /></Field>
                    <Field label="Часовой пояс"><input list="social-zones" value={accountZones[p.id] || zone} onChange={e=>{setPreview(undefined);setAccountZones(v=>({...v,[p.id]:e.target.value}));setOffsets(v=>({...v,[p.id]:''}));}} /></Field>
                  </section>)}
                  <datalist id="social-zones">{timeZones.map(z=><option key={z} value={z}/>)}</datalist>
                </div>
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
              <Action secondary onClick={()=>setTab('edit')}>Вернуться к публикации</Action>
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
