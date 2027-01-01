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
import { newDayjs } from '@gitroom/frontend/components/layout/set.timezone';
import { useBtty, useBttyData, errorText } from './api';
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
import { defaultZone, localInput, timeZones, zonedAlternatives } from './time';
import { ScheduleTime, resolveScheduleTime } from './schedule-time';
import { useUnsaved } from './unsaved';
import './home.css';
import './content-editor.css';
import { AccountAvatar } from './account-avatar';
import { socialSelectionExtensions, renderSocialSelectionToolbar } from './social-selection-toolbar';
import { BttyIcon } from './icons';
import { BttyNativeLocale } from './native-locale';
import { SocialFormatPicker, SocialPreview, supportsSocialFormat, sameSocialMedia, SocialNotice, socialFormatLabel } from './social-workspace';
import { SocialHeaderControls } from './social-header';
import { SocialLinkControl } from './social-link-preview';
import {telegramIssues,telegramLimits,telegramPlan,telegramSettingsIssue,telegramPrivateFiles,telegramDocuments,telegramAudio} from '@gitroom/helpers/utils/telegram-plan';
import {telegramActionLabel} from './telegram-action-label';
import { TelegramPreview, telegramFile } from './telegram-preview';
import { PostAttachment } from './post-attachment';
import { PostMediaViewer } from './post-media-viewer';
import { RichPreview } from './content';
import {articleFields,articlePdfIds,remapArticle,reorderGalleryMedia,socialArticleHtml,withArticleMedia,wordpressArticleHtml,wordpressArticleMedia,wordpressPhotoDetails,type ArticlePart} from './wordpress-article';
import {WordpressArticlePreview} from './wordpress-article-preview';
import { MaxPreview } from './max-preview';
import { VkPreview } from './vk-preview';
import { InstagramFeedPreview } from './instagram-preview';
import { ThreadsPreview } from './threads-preview';
import { YoutubeFeedPreview, YoutubeShortsPreview, youtubeMediaIssues } from './youtube-preview';
import { OdnoklassnikiPreview } from './odnoklassniki-preview';
import { TiktokPreview } from './tiktok-preview';
import { StoryPreview } from './story-preview';
import {SocialBlockEditor} from './social-block-editor';
import {SocialEmoji} from './social-emoji';
import {useSocialQuickCommands} from './social-quick-commands';
import {SocialPlatformSettings,hasSocialPlatformSettings,showsSocialPlatformSettings,socialPlatformDefaults} from './social-platform-settings';
import {SocialUploadProgress} from './social-upload-progress';
import {useSocialMediaSizes,telegramStoryIssues,StoryUploadBar} from './social-media-presentation';
import { SocialPreviewColumns } from './social-preview-columns';
import {socialTextLimit,socialTextInfo} from './social-text-limits';
import {SocialTextBudgetContext,SocialTextCounter,SocialTextLimitMessages,SocialTextWarning} from './social-text-limit-preview';

import {telegramPostSettings,withFileDetails,newSocialVersion,readSocialVersions,postUrl,hasPublicationTitle,publicationTitle,type Content,type Destination,type Media,type SocialVersion,type PostAttachments} from './social-versions';
import {SocialPostTools,SocialDraftFields,typographPost,hashtagCount,PostAttachmentFields} from './social-post-tools';
import {SocialToolIcon} from './social-tool-icons';
import {SocialPollPreview} from './social-poll';
import {SocialPostActions,readRubric,readPostSchedule,scheduleDetails,type Rubric,type PostSchedule} from './social-post-actions';
import {SocialDraftBackup,type DraftSnapshot} from './social-draft-backup';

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
// than a version captured before a later edit. Unmounted editors cannot
// write to another version when a media callback finishes.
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
function formatWarning(target: Destination, format: string, account: any) {
  const name = account?.name || target.platformKey;
  if (format === 'story') {
    return ['tiktok','tiktok-business'].includes(target.platformKey) ? 'Аккаунт '+name+' не поддерживает Story.' : '';
  }
  if (['ok','odnoklassniki'].includes(target.platformKey) && format === 'short_video') {
    return 'Аккаунт «'+name+'» не поддерживает Reels/Shorts/Clips.';
  }
  return supportsSocialFormat(account, format) ? '' : 'Аккаунт «'+name+'» не поддерживает формат «'+labels[format]+'».';
}

function limitFor(target: Destination, version: SocialVersion) {
  const meta = getProviderSettingsMeta(Providers.find(p=>p.identifier===target.platformKey)?.component);
  return socialTextLimit(target.platformKey, version.formatKey, version.pictures.length, meta?.maximumCharacters);
}

function AccountTooltip({anchor, name}: {anchor: HTMLElement; name: string}) {
  const tip = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const element = tip.current!;
    const rect = anchor.getBoundingClientRect();
    const {width, height} = element.getBoundingClientRect();
    const center = rect.left + rect.width / 2;
    const left = Math.max(8, Math.min(center - width / 2, window.innerWidth - width - 8));
    const above = rect.top >= height + 12;
    element.style.left = left + 'px';
    element.style.top = (above ? rect.top - height - 6 : rect.bottom + 6) + 'px';
    element.style.setProperty('--arrow-x', (center - left) + 'px');
    element.dataset.above = String(above);
  }, [anchor, name]);
  return createPortal(<span ref={tip} role="tooltip" className="b-social-account-tip">{name}</span>, document.body);
}

type AccountChoice = Pick<Destination, 'integrationId' | 'platformKey'>;

function MediaProgress({uppy,cropTarget,articleUpload}: {
  uppy: any;
  cropTarget: React.MutableRefObject<string | undefined>;
  articleUpload: React.MutableRefObject<((media:Media[])=>void)|undefined>;
}) {
  useEffect(()=>{
    const cancel = () => {
      cropTarget.current=undefined;
      articleUpload.current?.([]);
      articleUpload.current=undefined;
    };
    const complete = (result: {successful: unknown[]}) => {
      if (!result.successful.length) cancel();
    };
    uppy.on('complete',complete);
    uppy.on('cancel-all',cancel);
    return ()=>{
      uppy.off('complete',complete);
      uppy.off('cancel-all',cancel);
    };
  },[uppy,cropTarget,articleUpload]);
  return <SocialUploadProgress uppy={uppy}/>;
}

const noRecipientsMessage = 'Пожалуйста, выберите аккаунты для публикации.';

function socialCaption(version:SocialVersion) {
  const {content,formatKey,article}=version;
  if(formatKey==='story')return '';
  return formatKey==='post'&&article?.length?socialArticleHtml(content.body,article):content.body;
}

function versionChecks(version:SocialVersion,accounts:any[],sizes:ReturnType<typeof useSocialMediaSizes>['sizes']) {
  const {targets,content,formatKey,pictures} = version;
  const body = socialCaption(version);
  const accountFor = (target: Destination) => accounts.find(a=>a.integrationId===target.integrationId);
  const info = (target: Destination) => socialTextInfo(body,content.format,target.platformKey,limitFor(target,version));
  const infos = targets.map(info);
  const counter = infos[0] || socialTextInfo(body,content.format,'');
  const counts = infos.map(info=>info.count);
  const range: [number,number] | undefined = counts.length > 1 ? [Math.min(...counts),Math.max(...counts)] : undefined;
  const textWarnings: SocialTextWarning[] = [];
  const documents=pictures.filter(file=>file.document || file.mime && telegramAudio.includes(file.mime));
  const mediaWarnings = targets.flatMap((target,index) => {
    const bot = target.platformKey==='telegram' && accountFor(target)?.telegramBot;
    const settings=bot ? telegramPostSettings(version,target.settings) : target.settings;
    const plan = bot && telegramPlan(pictures.map(file=>({...telegramFile(file),...sizes[file.path]})),infos[index].text,settings);
    const issue = plan && (telegramSettingsIssue(settings, {
      firstComment:version.firstComment,location:version.location,...version.attachments,
      wordpressArticle:version.article?.length,
    }) || plan.issue);
    const issues = bot && formatKey!=='post'
      ? [{tone:'danger' as const,message:'Для отправки через бота выберите формат «Пост».'}]
      : issue && issue!=='TEXT' ? [{tone:'danger' as const,message:telegramIssues[issue]}]
      : documents.length && (target.platformKey!=='telegram' || formatKey!=='post')
      ? [{tone:'danger' as const,message:'Аккаунт «'+(accountFor(target)?.name||target.platformKey)+'» не поддерживает документы в этом формате.'}]
      : target.platformKey==='telegram' && formatKey==='post' && pictures.length>telegramLimits.album ? [{tone:'danger' as const,message:telegramIssues.MEDIA_COUNT}]
      : plan && plan.fallback && !issue ? [{tone:'warning' as const,message:telegramIssues[plan.fallback]}]
      : target.platformKey==='telegram' && formatKey==='post' && pictures.length && !issue &&
          infos[index].count>telegramLimits.caption && infos[index].count<=telegramLimits.message
        ? [{tone:'warning' as const,message:'Медиафайлы будут публиковаться отдельно от текста, т.к. текст более 1024 символов при размещении в Telegram.'}]
      : target.platformKey==='telegram' && formatKey==='story' ? telegramStoryIssues(pictures,sizes)
      : target.platformKey==='youtube' ? youtubeMediaIssues(pictures,formatKey) : [];
    return issues.map((issue,i)=>({...issue,integrationId:target.integrationId,clientId:target.clientId+'-'+i,noticeId:'b-social-media-warning-'+target.clientId+'-'+i}));
  });
  const formatWarnings = targets.map(target=>({...target,message:formatWarning(target,formatKey,accountFor(target))})).filter(w=>w.message);
  for (const [index,target] of targets.entries()) {
    const {count,limit,excess} = infos[index];
    if (!excess || limit===undefined) continue;
    const label = ({max:'Max',threads:'Threads',youtube:'YouTube','instagram-standalone':'Instagram','tiktok-business':'TikTok',vkontakte:'ВКонтакте',odnoklassniki:'Одноклассники'} as Record<string,string>)[target.platformKey] || platforms[target.platformKey] || target.platformKey;
    textWarnings.push({...target,platform:target.platformKey,label,accountName:accountFor(target)?.name||label,count,limit,excess,
      noticeId:'b-social-text-warning-'+target.clientId,message:'Вы превысили максимальную длину текста для '+label+'. Лишних символов — '+excess+'.'});
  }
  return {accountFor,counter,range,textWarnings,mediaWarnings,formatWarnings,caption:body};
}

function SocialVersionEditor({version, number, accounts, sizes, disabled, readOnly, update, selectAccounts, duplicate, remove, flushers, snapshots, quickCommands, showAccountNotice,onReady,uploadPdf,uploadDocuments,changeCover}: {
  changeCover:(id:string,cover?:File)=>void;
  uploadPdf:(file:File)=>Promise<Media>;
  uploadDocuments:(files:File[],visual?:Media[])=>void;
  onReady?:()=>void;
  showAccountNotice:boolean;
  quickCommands: ReturnType<typeof useSocialQuickCommands>;
  version: SocialVersion;
  number: number;
  accounts: any[];
  sizes: ReturnType<typeof useSocialMediaSizes>['sizes'];
  disabled: boolean;
  readOnly: boolean;
  update: (change: (version: SocialVersion) => SocialVersion) => void;
  selectAccounts: (selection: AccountChoice[], checked: boolean) => void;
  duplicate?: () => void;
  remove?: () => void;
  flushers: React.MutableRefObject<Set<() => void>>;
  snapshots: React.MutableRefObject<Map<string,string>>;
}) {
  const [viewerId,setViewerId]=useState<string>();
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [editorRevision, setEditorRevision] = useState(0);
  const [commentOpen, setCommentOpen] = useState(!!version.firstComment);
  const [locationOpen, setLocationOpen] = useState(false);
  const [urlUpload, setUrlUpload] = useState(false);
  const changeAttachments = (attachments: PostAttachments) => update(v=>({...v,attachments}));
  const uploadFiles = useRef<((files: File[]) => void) | undefined>(undefined);
  const textCommands = useRef<{insertText: (text: string)=>void} | undefined>(undefined);
  const cropTarget = useRef<string | undefined>(undefined);
  const articleUpload = useRef<((media:Media[])=>void)|undefined>(undefined);
  const [tooltip, setTooltip] = useState<{anchor: HTMLElement; name: string}>();
  const hideTooltip = () => setTooltip(undefined);
  useEffect(() => {
    if (!tooltip) return;
    window.addEventListener('scroll', hideTooltip, true);
    window.addEventListener('resize', hideTooltip);
    return () => {
      window.removeEventListener('scroll', hideTooltip, true);
      window.removeEventListener('resize', hideTooltip);
    };
  }, [tooltip]);
  const flushRef = useRef<(() => void) | undefined>(undefined);
  useEffect(() => {
    const flush = () => flushRef.current?.();
    flushers.current.add(flush);
    return () => { flushers.current.delete(flush); };
  }, [flushers]);

  const {targets, content, formatKey, pictures} = version;
  const isArticle = formatKey==='post' && targets.some(t=>t.platformKey==='wordpress');
  const mediaRef = useRef(pictures);
  mediaRef.current=pictures;
  const story = formatKey==='story';
  const body = story ? '' : content.body;
  const {accountFor,counter,range,textWarnings,mediaWarnings,formatWarnings,caption} = versionChecks(version,accounts,sizes);
  const hashtags = hashtagCount(counter.text);
  const thumbnailRatios = Object.fromEntries(Object.entries(sizes).map(([path,size])=>[path,size.width/size.height]));
  const settingsTargets = targets.map(target=>{
    const account = accountFor(target);
    return {...target,formatKey,name:account?.name,telegramBot:account?.telegramBot,wordpressSite:account?.wordpressSite,
      publicationTitle:target.platformKey==='wordpress' ? publicationTitle(version) : undefined};
  });
  const nativeTargets = targets.filter(t=>!hasSocialPlatformSettings(t.platformKey) &&
    !['max','ok','odnoklassniki'].includes(t.platformKey) &&
    getProviderSettingsMeta(Providers.find(p=>p.identifier===t.platformKey)?.component)?.SettingsComponent);
  const telegramOnly=settingsTargets.length>0 && settingsTargets.every(t=>t.telegramBot);
  const hasSettings = !story && (settingsTargets.some(showsSocialPlatformSettings) || nativeTargets.length>0);
  const showTitle = !story && targets.some(hasPublicationTitle);
  const settings = targets[0]?.settings || content.settings;
  const changeBody = (body: string) => {
    if (body===content.body) return;
    snapshots.current.set(version.key,body);
    update(v=>({...v,content:{...v.content,body,format:'html'}}));
  };
  const changeMedia = (media: Media[]) => {
    if (!sameSocialMedia(media,pictures)) update(v=>({...v,pictures:media,
      article:v.article && remapArticle(v.article,v.pictures,media)}));
  };
  const changeArticle = (body:string,article:ArticlePart[],restoredMedia?:Media[])=>{
    snapshots.current.set(version.key,body);
    if(restoredMedia)mediaRef.current=restoredMedia;
    update(v=>({...v,article,pictures:restoredMedia??v.pictures,content:{...v.content,body,format:'html'}}));
  };
  const appendMedia = (media: Media[]) => {
    const complete=articleUpload.current;
    articleUpload.current=undefined;
    if(complete){
      mediaRef.current=[...pictures,...media];
      update(v=>({...v,pictures:[...v.pictures,...media]}));
      complete(media);
      return;
    }
    const replace = cropTarget.current;
    cropTarget.current = undefined;
    if (replace && media.length===1) changeMedia(pictures.map(p=>p.id===replace?media[0]:p));
    else if (!replace) {
      changeMedia([...pictures,...media]);
      if(isArticle)setEditorRevision(value=>value+1);
    }
  };
  const toggleComment = () => {
    if (commentOpen) update(v=>({...v,firstComment:undefined,commentStyle:undefined}));
    setCommentOpen(!commentOpen);
  };
  const replaceBody = (next: string) => {
    if (next===content.body || disabled) return;
    changeBody(next);
    setEditorRevision(value=>value+1);
  };
  const formatText = () => {
    flushRef.current?.();
    const current = snapshots.current.get(version.key) ?? content.body;
    replaceBody(typographPost(current));
  };
  const changeSettings = (matches: (target: Destination)=>boolean, patch: Record<string,any>) => {
    update(v=>({...v,targets:v.targets.map(t=>{
      if (!matches(t)) return t;
      const next = {...t.settings,...patch};
      if (t.platformKey==='telegram' && patch.send_in_circle) delete next.telegramMode;
      if (next.telegramMode===undefined) delete next.telegramMode;
      return {...t,settings:next};
    })}));
  };
  const chosenIds = new Set(targets.map(t=>t.integrationId));
  const allSelected = accounts.length > 0 && accounts.every(a=>chosenIds.has(a.integrationId));
  const integration: any = {
    id:targets[0]?.integrationId || 'common', name:targets[0] ? accountFor(targets[0])?.name || targets[0].platformKey : 'Публикация',
    identifier:targets[0]?.platformKey || '', picture:targets[0] ? accountFor(targets[0])?.picture : undefined,
    editor:'normal', inBetweenSteps:false, additionalSettings:'[]', time:[],
  };
  return <section className="b-social-compose b-home-panel b-stack" aria-label={'Версия поста '+number}>
    <div className="b-social-version-tools">
      <SocialFormatPicker value={formatKey} accounts={targets.map(accountFor)}
        disabled={disabled} onChange={next=>{
          if (next===formatKey) return;
          flushRef.current?.();
          update(v=>({...v,formatKey:next}));
        }}/>
      {duplicate && remove && <div className="b-social-version-actions">
        <button type="button" aria-label={'Дублировать версию '+number} title="Дублировать версию" disabled={disabled} onClick={duplicate}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V4a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h1"/>
          </svg>
        </button>
        <button className="b-social-remove-version" type="button" aria-label={'Удалить версию '+number} title="Удалить версию" disabled={disabled} onClick={remove}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/>
          </svg>
        </button>
      </div>}
    </div>
    <div className="b-social-account-section">
      <div className="b-social-accounts" role="group" aria-label="Аккаунты">
        {accounts.map(account=>{
          const chosen = chosenIds.has(account.integrationId);
          const name = account.name || account.platformKey;
          const showTooltip = (event: React.SyntheticEvent<HTMLElement>)=>setTooltip({anchor:event.currentTarget,name});
          const format = formatWarnings.find(w=>w.integrationId===account.integrationId);
          const media = mediaWarnings.find(w=>w.integrationId===account.integrationId);
          const text = textWarnings.find(w=>w.integrationId===account.integrationId);
          const warning = format || media || text;
          const formatLabel = socialFormatLabel(account,formatKey);
          return <span key={account.integrationId} className="b-social-account-anchor" onMouseEnter={showTooltip} onMouseLeave={hideTooltip}>
            <button type="button" className="b-social-account" aria-pressed={chosen} aria-label={'Аккаунт: '+name}
              onFocus={showTooltip} onBlur={hideTooltip} onKeyDown={event=>{if(event.key==='Escape')hideTooltip();}}
              aria-describedby={[format&&'b-social-format-warning-'+format.clientId,media?.noticeId,text?.noticeId].filter(Boolean).join(' ')||undefined}
              disabled={disabled} onClick={()=>selectAccounts([account],!chosen)}>
              <AccountAvatar name={name} picture={account.picture} platform={account.platformKey} warning={warning?.message}/>
              {formatLabel && <span className="b-social-format-label" aria-hidden="true">{formatLabel}</span>}
              <span>{name}</span>
              <span className="b-social-account-mark" aria-hidden="true">{chosen && <svg viewBox="0 0 16 16"><path d="m4 8 3 3 5-6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>}</span>
            </button>
          </span>;
        })}
        {accounts.length > 0 && <label className="b-social-setting-row b-social-select-all">
          <input type="checkbox" checked={allSelected} disabled={disabled}
            onChange={event=>selectAccounts(accounts,event.target.checked)}/>
          <span className="b-social-setting-check" aria-hidden="true"><svg viewBox="0 0 16 16"><path d="m3 8 3 3 7-7"/></svg></span>
          <span>Все</span>
        </label>}
        <WriteOnly><Link className="b-social-add-account" href="/btty/channels" aria-label="Добавить аккаунт" title="Добавить аккаунт"><BttyIcon name="plus"/></Link></WriteOnly>
      </div>
      {tooltip && <AccountTooltip {...tooltip}/>}
      {textWarnings.map(w=><span key={w.clientId} className="sr-only" id={w.noticeId}>{w.message}</span>)}
    </div>
    {showTitle && <h1 className="b-social-editor-title">
      <label>
        <input aria-label="Заголовок публикации" placeholder=" " maxLength={targets.some(t=>t.platformKey==='youtube')?100:500}
          value={publicationTitle(version)??''} disabled={disabled}
          onChange={event=>{
            const title = event.target.value;
            update(v=>({...v,content:{...v.content,title}}));
          }}/>
        <span>Заголовок</span>
      </label>
    </h1>}
    <IntegrationContext.Provider value={{
      controlledCurrent:targets.length ? integration.id : 'global', integration, allIntegrations:[integration], date:newDayjs(),
      value:[{content:body,image:pictures}],
    }}>
      <fieldset disabled={readOnly} className="b-social-editor" data-format={formatKey} data-article={isArticle}>
        <SocialNativeEditor hideEmoji
          extraTools={story ? null : <SocialEmoji disabled={disabled} insert={value=>textCommands.current?.insertText(value)}/>}
          informationOverride={story ? null : <div className="b-social-counters">
            <SocialTextCounter {...counter} range={range}/>
            <span aria-label={'Хэштегов: '+hashtags} title="Хэштеги"><SocialToolIcon name="hashtag"/>{hashtags}</span>
          </div>}
          textEditor={({onFiles,registerCommands})=>{
            if (story) return null;
            uploadFiles.current=onFiles;
            return <SocialBlockEditor key={isArticle?'wp-'+editorRevision:editorRevision} value={body} onReady={onReady} registerCommands={commands=>{
              textCommands.current=commands;
              registerCommands(commands);
            }}
              article={isArticle?{
                uploadPdf,
                parts:withArticleMedia(version.article||[],pictures),media:()=>mediaRef.current,
                upload:(files,complete)=>{
                  if(articleUpload.current||disabled){complete([]);return;}
                  articleUpload.current=complete;
                  onFiles(files);
                },
                remove:ids=>update(v=>({...v,pictures:v.pictures.filter(m=>!ids.includes(m.id))})),
                reorder:ids=>{
                  mediaRef.current=reorderGalleryMedia(mediaRef.current,ids);
                  update(v=>({...v,pictures:reorderGalleryMedia(v.pictures,ids)}));
                },
                change:changeArticle,
              }:undefined}
              limitBody={caption} limitWarnings={textWarnings} readOnly={readOnly} onFiles={onFiles} flushRef={flushRef} onChange={changeBody}/>;
          }}
          selectionExtensions={socialSelectionExtensions} selectionToolbar={renderSocialSelectionToolbar}
          compact thumbnailRatios={thumbnailRatios} uploadProgress={uppy=><MediaProgress uppy={uppy} cropTarget={cropTarget} articleUpload={articleUpload}/>}
          uploadDocuments={formatKey==='post' && !isArticle ? uploadDocuments : undefined}
          renderAttachment={formatKey==='post' && !isArticle ? file=>{
            const media=pictures.find(p=>p.id===file.id);
            if (!media) return;
            return <PostAttachment file={{...media,mime:telegramFile(media).mime}} files={pictures} disabled={disabled}
              zoom={()=>setViewerId(media.id)}
              save={details=>update(v=>({...v,pictures:v.pictures.map(p=>p.id===media.id
                ? {...p,details:details.title || details.description ? details : undefined} : p)}))}
              remove={()=>changeMedia(pictures.filter(p=>p.id!==media.id))}
              cover={telegramOnly ? cover=>changeCover(media.id,cover) : undefined}
              mode={settings?.telegramMode}
              changeMode={telegramOnly ? telegramMode=>changeSettings(t=>t.platformKey==='telegram',{telegramMode,send_in_circle:false}) : undefined}/>;
          } : undefined}
          mediaActions={controls=>story ? <StoryUploadBar {...controls} disabled={disabled}/> :
            <SocialPostTools telegramOnly={telegramOnly} upload={controls.upload} pictures={pictures} disabled={disabled} article={isArticle}
              quickCommands={quickCommands} text={counter.text} body={body} replaceBody={replaceBody}
              insertText={value=>textCommands.current?.insertText(value)}
              attachments={version.attachments} changeAttachments={changeAttachments} openUpload={()=>setUrlUpload(true)}
              commentOpen={commentOpen} toggleComment={toggleComment} formatText={formatText}
              hasLocation={!!version.location} openLocation={()=>setLocationOpen(true)}
              settingsOpen={hasSettings ? settingsOpen : undefined} toggleSettings={()=>setSettingsOpen(value=>!value)}
              crop={(media,file)=>{
                if (!uploadFiles.current) return;
                cropTarget.current=media.id;
                uploadFiles.current([file]);
              }}/>}
          disableMentions readOnly={readOnly} active totalPosts={1} value={body} editorType="normal"
          totalChars={100000} chars={{}} comments={false} selectedIntegration={[]} dummy={false}
          pictures={isArticle?[]:pictures} allValues={[{content:body,media:pictures}]} onChange={changeBody}
          setImages={changeMedia} appendImages={appendMedia}/>
      </fieldset>
    </IntegrationContext.Provider>
    {viewerId && <PostMediaViewer files={pictures.map(p=>({...p,mime:telegramFile(p).mime}))}
      initialId={viewerId} close={()=>setViewerId(undefined)}/>}
    {!story && <SocialDraftFields commentOpen={commentOpen} removeComment={toggleComment}
      telegramOnly={telegramOnly} locationOpen={locationOpen} closeLocation={()=>setLocationOpen(false)} version={version} disabled={disabled}
      change={fields=>update(v=>({...v,...fields}))}/>}
    {!story && <PostAttachmentFields telegramOnly={telegramOnly} attachments={version.attachments} change={changeAttachments} disabled={disabled}
      urlUpload={urlUpload} closeUpload={()=>setUrlUpload(false)} uploadFile={file=>uploadFiles.current?.([file])}/>}
    {settingsOpen && hasSettings && <SocialPlatformSettings targets={settingsTargets} disabled={disabled} onClose={()=>setSettingsOpen(false)}
      onAccountChange={(clientId,key,value)=>changeSettings(t=>t.clientId===clientId,{[key]:value})}
      onChange={(key,platforms,value)=>changeSettings(t=>platforms.includes(t.platformKey) &&
        showsSocialPlatformSettings({...t,formatKey}),{[key]:value})}>
      {telegramOnly && pictures.length>0 && !pictures.some(p=>p.document || p.mime?.startsWith('audio/')) && <>
        <label className="b-social-setting-row">
          <input type="checkbox" checked={settings.telegramMode==='file'} onChange={event=>
            changeSettings(t=>t.platformKey==='telegram',{telegramMode:event.target.checked?'file':undefined,send_in_circle:false})}/>
          <span>Отправить файлом</span>
        </label>
        {pictures.length===1 && pictures[0].mime==='video/mp4' && !pictures[0].inspection?.audioCodec &&
          <label className="b-social-setting-row">
            <input type="checkbox" checked={settings.telegramMode==='animation'} onChange={event=>
              changeSettings(t=>t.platformKey==='telegram',{telegramMode:event.target.checked?'animation':undefined,send_in_circle:false})}/>
            <span>Отправить как анимацию</span>
          </label>}
      </>}
      {nativeTargets.map(t=><div key={t.clientId}>
        <strong>{accountFor(t)?.name || t.platformKey}</strong>
        <ProviderFields platform={t.platformKey} readOnly={disabled} settings={t.settings} onChange={changes=>{
          const merged = {...changes,...(t.settings.bttyLinkPreview?{bttyLinkPreview:t.settings.bttyLinkPreview}:{})};
          if (JSON.stringify(merged)!==JSON.stringify(t.settings)) changeSettings(row=>row.clientId===t.clientId,merged);
        }}>{null}</ProviderFields>
      </div>)}
    </SocialPlatformSettings>}
    {!story && !version.attachments?.link && <SocialLinkControl telegram={telegramOnly} body={body} settings={settings} disabled={disabled} onChange={next=>{
      if (targets.length) changeSettings(()=>true,{bttyLinkPreview:next.bttyLinkPreview});
      else update(v=>({...v,content:{...v.content,settings:next}}));
    }}/>}
    <div className="b-social-notices">
      {showAccountNotice && !targets.length && <SocialNotice tone="danger">{noRecipientsMessage}</SocialNotice>}
      <SocialTextLimitMessages warnings={textWarnings.map(w=>({...w,noticeId:'b-social-editor-text-warning-'+w.clientId}))}/>
      {mediaWarnings.map(w=><SocialNotice key={w.clientId} id={w.noticeId} tone={w.tone}>{w.message}</SocialNotice>)}
      {!!targets.length && story && !pictures.length && <SocialNotice>Добавьте фото или видео для Story.</SocialNotice>}
      {!!targets.length && !story && !counter.text.trim() && !pictures.length && !version.attachments?.poll && !version.locationPoint && !version.attachments?.repost && <SocialNotice help="Введите текст в редакторе или добавьте фото/видео. Пустой черновик можно сохранить.">
        Добавьте текст или медиа перед согласованием.
      </SocialNotice>}
      {counter.count > 100000 && <SocialNotice>Текст превышает лимит редактора: {counter.count} / 100000.</SocialNotice>}
      {formatWarnings.map(w=><SocialNotice key={w.clientId} id={'b-social-format-warning-'+w.clientId}
        help="Выберите поддерживаемый тип в этой версии или снимите аккаунт с публикации.">{w.message}</SocialNotice>)}
    </div>
  </section>;
}

function PostExtras({version,platform}: {version:SocialVersion;platform:string}) {
  const {poll,link,repost}=version.attachments || {};
  const telegram=platform==='telegram';
  const vk=platform==='vk' || platform==='vkontakte';
  const ok=platform==='ok' || platform==='odnoklassniki';
  const url=link && postUrl(link);
  const showLink=url && !(vk || ok || telegram);
  const showPoll=poll && (telegram || vk || ok);
  const showRepost=repost && (vk || platform==='x' || platform==='twitter');
  if (!showPoll && !showLink && !showRepost) return null;
  return <div className="b-social-post-extras" aria-label="Дополнения к публикации">
    {showLink && <div className="b-social-preview-extra"><SocialToolIcon name="link"/><span>{url}</span></div>}
    {showRepost && <div className="b-social-preview-extra"><SocialToolIcon name="repost"/><span>Репост<br/><span>{repost}</span></span></div>}
    {showPoll && !telegram && <SocialPollPreview poll={poll} platform={platform}/>}
  </div>;
}

function AccountPreview({version, target, account, previewMode, timestamp}: {
  version: SocialVersion;
  target: Destination;
  account: any;
  previewMode: 'mobile' | 'desktop';
  timestamp?: string;
}) {
  const {content, pictures, formatKey} = version;
  const {platformKey: platform} = target;
  const media=platform==='telegram' && formatKey==='post' ? pictures : pictures.filter(file=>!file.document && !file.mime?.startsWith('audio/'));
  const settings = platform==='telegram' && formatKey==='post' ? telegramPostSettings(version,target.settings)
    : formatKey!=='story' && version.attachments?.link
    ? {...target.settings,bttyAttachedLink:version.attachments.link} : target.settings;
  const {format} = content;
  const body = platform==='wordpress'&&formatKey==='post'?content.body:socialCaption(version);
  const name = account?.name || platforms[platform] || platform;
  const picture = account?.picture;
  const integration: any = {
    id: target.integrationId, name, identifier: platform, picture: picture || '/no-picture.jpg',
    editor:'normal', inBetweenSteps:false, additionalSettings:'[]', time:[],
  };
  const props = {name, picture, body, format, media, timestamp, settings};
  const mediaKey = media.map(m=>m.id || m.path).join('|');
  const story = formatKey==='story' && ['instagram','instagram-standalone','vk','telegram'].includes(platform);
  const post = formatKey==='post';
  const wordpress = platform==='wordpress' && post;
  const telegram = platform==='telegram' && !story;
  const instagram = ['instagram','instagram-standalone'].includes(platform) && !story;
  const vk = platform==='vk' && post;
  const max = platform==='max' && post;
  const threads = platform==='threads' && post;
  const youtube = platform==='youtube';
  const postTitle = wordpress || youtube ? publicationTitle(version) : undefined;
  const tiktok = ['tiktok','tiktok-business'].includes(platform);
  const ok = ['ok','odnoklassniki'].includes(platform);
  const limit = limitFor(target,version);
  const meta = getProviderSettingsMeta(Providers.find(p=>p.identifier===platform)?.component);
  const Preview = meta?.CustomPreviewComponent || GeneralPreviewComponent;
  const VideoPreview = formatKey==='short_video' ? YoutubeShortsPreview : YoutubeFeedPreview;
  const extras = formatKey==='story' ? null : <PostExtras version={version} platform={platform}/>;
  const location = version.location?.trim() ? {name:version.location,point:version.locationPoint} : undefined;
  const hasFeedExtras = telegram || vk || (ok && post);
  let card: React.ReactNode;
  if (story) card = <StoryPreview {...props} key={mediaKey} platform={platform}/>;
  else if (telegram) card = <TelegramPreview {...props} location={location} device={previewMode} poll={version.attachments?.poll}>{extras}</TelegramPreview>;
  else if (vk) card = <VkPreview {...props} device={previewMode} location={location} firstComment={version.firstComment}>{extras}</VkPreview>;
  else if (instagram) card = <InstagramFeedPreview {...props} location={location} firstComment={version.firstComment}/>;
  else if (max) card = <MaxPreview {...props}/>;
  else if (threads) card = <ThreadsPreview {...props} firstComment={version.firstComment}/>;
  else if (youtube) card = <VideoPreview {...props} title={postTitle}/>;
  else if (tiktok) card = <TiktokPreview {...props}/>;
  else if (ok) card = <OdnoklassnikiPreview {...props} location={location} key={mediaKey} formatKey={formatKey}>{extras}</OdnoklassnikiPreview>;
  else if (wordpress) card = <div className="b-social-wordpress">
    {postTitle && <h1>{postTitle}</h1>}
    <WordpressArticlePreview body={body} format={format} media={media} parts={version.article||[]}/>
  </div>;
  else card = <PreviewForm settings={settings}>
    <SocialPreview {...props} format={formatKey} platform={platform}>
      {body || media.length ? <Preview maximumCharacters={limit||100000}/> : <div className="b-social-preview-empty">
        <BttyIcon name="eye"/><p>Здесь появится ваша публикация</p>
      </div>}
    </SocialPreview>
  </PreviewForm>;
  return <section className="b-social-preview b-social-preview-item" aria-label={(platforms[platform] || platform)+' · '+name}
    data-telegram={telegram||undefined} data-max={max||undefined} data-vk={vk||undefined} data-instagram={instagram||undefined}
    data-threads={threads||undefined} data-youtube={youtube||undefined} data-tiktok={tiktok||undefined} data-ok={ok||undefined} data-story={story?platform:undefined}>
    {wordpress && <div className="b-wordpress-label">Wordpress</div>}
    {!story && !telegram && !vk && !instagram && !max && !threads && !youtube && !tiktok && !ok && !wordpress &&
      <p className="b-social-preview-channel">{platforms[platform]||platform} · {labels[formatKey]}</p>}
    <div className="b-social-preview-frame" data-format={formatKey}>
      <IntegrationContext.Provider value={{controlledCurrent:integration.id,integration,allIntegrations:[integration],
        date:newDayjs(),value:[{content:body,image:media}]}}>
        <SocialTextBudgetContext.Provider value={{platform,limit}}>{card}{!hasFeedExtras && extras}</SocialTextBudgetContext.Provider>
      </IntegrationContext.Provider>
    </div>
  </section>;
}

function commandPlan(command:{scheduledAt:string;timeZone:string}):PostSchedule {
  const {scheduledAt,timeZone}=command;
  const choices=zonedAlternatives(localInput(scheduledAt,timeZone),timeZone);
  const at=choices.find(value=>Date.parse(value)===Date.parse(scheduledAt)) || choices[0];
  return {when:'SCHEDULE',at,timeZone};
}

export function SocialEditor({
  contentId,
  initialFormat = 'post',
}: {
  contentId?: string;
  initialFormat?: string;
}) {
  const router = useRouter(),
    { request, run, busy, role, error, message } = useBtty(),
    { backendUrl } = useVariables();
  const loaded = useBttyData(contentId ? '/content/' + contentId : null),
    accounts = useBttyData<any[]>('/content/capabilities');
  const [item, setItem] = useState<any>(),
    [title, setTitle] = useState(''),
    [versions,setVersions] = useState(()=>[newSocialVersion('initial',labels[initialFormat] ? initialFormat : 'post')]),
    [dirty, setDirty] = useState(false),
    [beforeRestore,setBeforeRestore] = useState<DraftSnapshot>(),
    [backupError,setBackupError] = useState(false),
    [editorGeneration,setEditorGeneration] = useState(0),
    [prepared,setPrepared] = useState(false),
    [readyVersions,setReadyVersions] = useState<string[]>([]),
    [opened,setOpened] = useState(false),
    [rubric,setRubric] = useState<Rubric>(),
    [plan,setPlan] = useState<PostSchedule>(),
    [contentChanged,setContentChanged] = useState(false),
    [sendNow,setSendNow] = useState(false),
    [deliveryNotice,setDeliveryNotice] = useState<string>(),
    [actionNotice,setActionNotice] = useState<string>(),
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
  useEffect(()=>{
    setActionNotice(error || message || undefined);
  },[error,message]);
  useEffect(() => {
    setTopActions(document.getElementById('b-social-top-actions'));
    if (window.matchMedia?.('(max-width:820px)').matches) setSideCollapsed(true);
  }, []);
  const flushers = useRef(new Set<() => void>());
  const quickCommands = useSocialQuickCommands();
  const writable = ['ADMIN', 'SUPERADMIN'].includes(role);
  const backup = useRef<SocialDraftBackup | undefined>(undefined);
  const snapshots = useRef(new Map<string,string>());
  const flushAll = () => flushers.current.forEach(flush=>flush());
  const assetMime = useRef<Record<string, string>>({});
  const [openedCommand] = useState(()=>typeof window==='undefined' ? null : new URLSearchParams(window.location.search).get('dispatch'));
  const [openedPublication] = useState(()=>typeof window==='undefined' ? null : new URLSearchParams(window.location.search).get('publication'));
  const cardClient = (value:any) => value?.publications.find((p:any)=>p.id===openedPublication && !p.archived)?.clientId;
  const staleCommand=!!openedCommand && !!item && item.scheduled?.id!==openedCommand;
  const sameDraft=(before:any,after:any)=>JSON.stringify([before.title,before.formatKey,before.publications])===
    JSON.stringify([after.title,after.formatKey,after.publications]);
  const mediaState = useBttyData<any[]>(
    contentId ? '/content/' + contentId + '/assets' : null
  );
  const materialId = useRef(contentId),
    createKey = useRef(id()),
    writeKeys = useRef(new Map<string, string>()),
    hydrated = useRef(false);
  const [privatePending,setPrivatePending]=useState(false);
  const uploading=useLaunchStore(state=>state.locked)||privatePending;
  const url = (asset: string, owner = materialId.current, pdf=false) =>
    backendUrl +
    '/btty/v1/content/' +
    owner +
    '/asset-versions/' +
    asset +
    '/download?filename=' +
    asset +
    (pdf || assetMime.current[asset]==='application/pdf'?'.pdf':assetMime.current[asset]==='video/mp4'?'.mp4':'.image');
  async function uploadPrivate(files:File[],article:boolean,cover=false):Promise<Media[]>{
    if(uploading||busy||!writable)throw new Error('Загрузка недоступна');
    setPrivatePending(true);
    try {
      if(!materialId.current){
        const created=await request('/content','POST',{type:'SOCIAL',format:'post',title:title.trim()||'Публикация'},createKey.current);
        materialId.current=created.id;
      }
      const owner=materialId.current!;
      const session=await request('/session');
      const uploaded:Media[]=[];
      for (const file of files) {
        const body=new FormData();
        body.append('file',file,encodeURIComponent(file.name));
        const response=await fetch(backendUrl+'/btty/v1/content/'+owner+(cover?'/video-cover':article?'/article-pdf':'/post-document'),{
          method:'POST',credentials:'include',headers:{'x-btty-csrf':session.csrfToken},body,
        });
        if(!response.ok) {
          const error=await response.json().catch(()=>({}));
          throw new Error(error.code ? errorText(response.status,error.code) :
            'Проверьте формат и размер файла.');
        }
        const asset=await response.json();
        const mime=asset.mime || 'application/pdf';
        assetMime.current[asset.id]=mime;
        const info={name:file.name,byteSize:file.size};
        uploaded.push({id:asset.id,path:url(asset.id,owner),frozen:true,mime,inspection:asset.inspection,
          ...(!article ? telegramDocuments.includes(mime) ? {document:info} : {fileInfo:info} : {})});
      }
      // Registering an immutable asset advances the item's version. Adopt
      // that version only if nobody changed the actual publications.
      if(item){
        const latest=await request('/content/'+owner);
        if(sameDraft(item,latest))setItem(latest);
      }
      return uploaded;
    } finally {
      setPrivatePending(false);
    }
  }
  async function uploadPdf(file:File) {
    return (await uploadPrivate([file],true))[0];
  }
  async function changeCover(key:string,videoId:string,file?:File) {
    try {
      const cover=file ? (await uploadPrivate([file],false,true))[0] : undefined;
      updateVersion(key,version=>({
        ...version,
        pictures:version.pictures.map(p=>p.id===videoId?{...p,poster:cover?.path}:p),
        targets:version.targets.map(t=>{
          if(t.platformKey!=='telegram')return t;
          const covers={...t.settings.bttyVideoCovers};
          if(cover)covers[videoId]=cover.id;
          else delete covers[videoId];
          return {...t,settings:{...t.settings,bttyVideoCovers:covers}};
        }),
      }));
    } catch (e) {
      setDeliveryNotice((e as Error).message);
    }
  }
  async function uploadDocuments(key:string,files:File[],visual:Media[]=[]) {
    try {
      const documents=files.filter(file=>telegramPrivateFiles.test(file.name));
      const uploaded=await uploadPrivate(documents,false);
      const ordered=files.map(file=>documents.includes(file) ? uploaded.shift()! : visual.shift()!);
      updateVersion(key,version=>{
        const ids=new Set(version.pictures.map(file=>file.id));
        const next=ordered.filter(file=>{
          if (ids.has(file.id)) return false;
          ids.add(file.id);
          return true;
        });
        return {...version,pictures:[...version.pictures,...next]};
      });
    } catch (e) {
      setDeliveryNotice((e as Error).message);
    }
  }
  useEffect(() => {
    if (!loaded.data || mediaState.loading || mediaState.error || hydrated.current) return;
    const filesById=new Map<string,Pick<Media,'document'|'fileInfo'|'mime'|'inspection'>>();
    for (const asset of mediaState.data || []) {
      for (const version of asset.versions) {
        assetMime.current[version.id]=version.mime;
        filesById.set(version.id,{mime:version.mime,inspection:version.inspection});
        if (version.media?.originalName) {
          const file={name:version.media.originalName,byteSize:version.byteSize};
          filesById.set(version.id,{...filesById.get(version.id),...(version.media.type==='document' ? {document:file} : {fileInfo:file})});
        }
      }
    }
    hydrated.current = true;
    snapshots.current.clear();
    const value = loaded.data;
    setItem(value);
    materialId.current = value.id;
    setTitle(value.title);
    setRubric(readRubric(value.common?.content?.settings?.bttyRubric));
    const settings=value.common?.content?.settings;
    setPlan(value.scheduled ? commandPlan(value.scheduled) :
      readPostSchedule(settings?.bttyCardSchedules?.[cardClient(value)] ?? settings?.bttySchedule));
    setVersions(readSocialVersions(value,(asset,pdf)=>url(asset,value.id,pdf),filesById));
    if (new URLSearchParams(window.location.search).get('tab')==='discussion') {
      setSideMode('discussion');
      setSideCollapsed(false);
      setMobilePane('preview');
    }
  }, [loaded.data,mediaState.data,mediaState.loading,mediaState.error]);
  function applySnapshot(snapshot:DraftSnapshot) {
    if(!contentId)materialId.current=snapshot.owner;
    snapshots.current.clear();
    setTitle(snapshot.title);
    setVersions(snapshot.versions);
    setRubric(snapshot.rubric);
    setPlan(snapshot.plan);
    setEditorGeneration(value=>value+1);
    setPreview(undefined);
    setDeliveryNotice(undefined);
    setActionNotice(undefined);
  }
  useEffect(()=>{
    if(!role || accounts.loading || accounts.error || quickCommands.loading || mediaState.loading || (contentId && !item)) return;
    setPrepared(true);
    if(!writable || !quickCommands.scope || !accounts.data || item?.type==='ARTICLE') return;
    const copy=new SocialDraftBackup(quickCommands.scope,item?.id,item?.version);
    backup.current=copy;
    try {
      const restored=copy.read((asset,owner,pdf)=>url(asset,item?.id||owner,pdf));
      if(restored && !dirty){
        setBeforeRestore({title,versions,rubric,plan});
        applySnapshot(restored);
        setDirty(true);
        setContentChanged(true);
      }
    } catch {
      setBackupError(true);
    }
    return ()=>{backup.current=undefined;};
  },[role,writable,quickCommands.scope,quickCommands.loading,accounts.data,accounts.loading,accounts.error,mediaState.loading,item?.id,item?.version]);
  useEffect(()=>{
    if(prepared && !opened && versions.every(v=>v.formatKey==='story' || readyVersions.includes(v.key)))
      setOpened(true);
  },[prepared,opened,versions,readyVersions]);
  const currentVersions = () => versions.map(v=>snapshots.current.has(v.key)
    ? {...v,content:{...v.content,body:snapshots.current.get(v.key)!,format:'html'}} : v);
  function writeBackup() {
    try {
      return backup.current?.write({owner:materialId.current,title,versions:currentVersions(),rubric,plan}) === true;
    } catch {
      return false;
    }
  }
  function flushBackup() {
    flushAll();
    return writeBackup();
  }
  useUnsaved(dirty||uploading,()=>!uploading && flushBackup());
  useEffect(()=>{
    if(!dirty || !backup.current) return;
    setBackupError(!writeBackup());
    window.addEventListener('pagehide',flushBackup);
    return ()=>window.removeEventListener('pagehide',flushBackup);
  },[dirty,versions,title,rubric,plan,quickCommands.scope,accounts.data,writable,item?.id,item?.version]);
  function clearBackup() {
    try {
      backup.current?.clear();
      setBackupError(false);
    } catch {
      setBackupError(true);
    }
    setBeforeRestore(undefined);
  }
  function rollback() {
    if(!beforeRestore) return;
    clearBackup();
    applySnapshot(beforeRestore);
    setDirty(false);
    setContentChanged(false);
  }
  const edit = (dateOnly=false) => {
    if (!dateOnly) setContentChanged(true);
    setDirty(true);
    setDeliveryNotice(undefined);
    setActionNotice(undefined);
    setPreview(undefined);
  };
  const {sizes:mediaSizes,record:recordSize} = useSocialMediaSizes(versions.flatMap(v=>
    v.formatKey==='story'&&v.targets.some(t=>t.platformKey==='telegram')&&v.pictures.length===1?v.pictures:[]));
  const measureThumbnail=(event:React.SyntheticEvent)=>{
    const media=event.target;
    if(!(media instanceof HTMLImageElement||media instanceof HTMLVideoElement))return;
    const path=media.getAttribute('src');
    if(!path || !media.closest('.b-social-media-thumb,.b-social-preview-frame'))return;
    if(media instanceof HTMLImageElement)recordSize(path,media.naturalWidth,media.naturalHeight);
    else recordSize(path,media.videoWidth,media.videoHeight);
  };
  const updateVersion = (key:string, change:(version:SocialVersion)=>SocialVersion) => {
    edit();
    setVersions(rows=>rows.map(v=>v.key===key?change(v):v));
  };
  const duplicateVersion = (sourceKey: string) => {
    flushAll();
    edit();
    const key=id();
    setVersions(rows=>{
      const index=rows.findIndex(v=>v.key===sourceKey);
      if (index<0) return rows;
      const source=rows[index];
      const copy=newSocialVersion(key,source.formatKey,source);
      return [...rows.slice(0,index+1),copy,...rows.slice(index+1)];
    });
  };
  const removeVersion = (key: string) => {
    edit();
    setVersions(rows=>rows.length>1 ? rows.filter(v=>v.key!==key) : rows);
    snapshots.current.delete(key);
  };
  const selectAccounts = (version: SocialVersion, selection: AccountChoice[], checked: boolean) => {
    const ids = new Set(selection.map(a=>a.integrationId));
    const removeAccounts = (v: SocialVersion) => ({
      ...v,content:{...v.content,title:publicationTitle(v)},targets:v.targets.filter(t=>!ids.has(t.integrationId)),
    });
    if (!checked) {
      updateVersion(version.key,removeAccounts);
      return;
    }
    // Keep an existing publication's identity when moving it to another editor.
    const existing = new Map(versions.flatMap(v=>v.targets.map(t=>[t.integrationId,t] as const)));
    const link = (version.targets[0]?.settings || version.content.settings)?.bttyLinkPreview;
    const additions = selection.filter(a=>!version.targets.some(t=>t.integrationId===a.integrationId)).map(account=>{
      const previous = existing.get(account.integrationId);
      return {
        clientId: previous?.clientId ?? id(), id: previous?.id,
        integrationId: account.integrationId, platformKey: account.platformKey,
        settings: {...(previous?.settings ?? socialPlatformDefaults(account.platformKey)),...(link ? {bttyLinkPreview:link} : {})},
      };
    });
    edit();
    setVersions(rows=>rows.map(v=>{
      if (v.key===version.key) return {...v,targets:[...v.targets,...additions]};
      if (!v.targets.some(t=>ids.has(t.integrationId))) return v;
      return removeAccounts(v);
    }));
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
  async function freeze(owner: string, media: Media[], assets: Map<string,string>) {
    const result = [];
    for (const m of media) {
      if (m.frozen) {
        result.push({ assetVersionId: m.id, cover: false });
        continue;
      }
      const cached = assets.get(m.id);
      if (cached) {
        result.push({assetVersionId:cached,cover:false});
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
      assets.set(m.id,registered.revision.id);
      assetMime.current[registered.revision.id] = registered.revision.mime;
      result.push({ assetVersionId: registered.revision.id, cover: false });
    }
    if (result[0]) result[0].cover = true;
    return result;
  }
  async function save(returnToDraft=false) {
    flushAll();
    if (uploading) throw new Error('Дождитесь окончания загрузки файлов.');
    const drafts = currentVersions().map(draft=>draft.formatKey==='post'&&draft.targets.some(t=>t.platformKey==='wordpress')
      ? {...draft,article:withArticleMedia(draft.article||[],draft.pictures)} : draft);
    const unassigned = drafts.find(v=>!v.targets.length);
    const warnings = drafts.flatMap(v=>v.targets.map(t=>formatWarning(t,v.formatKey,accounts.data?.find(a=>a.integrationId===t.integrationId)))).filter(Boolean);
    if (warnings.length) throw new Error(warnings.join(' ')+' Выберите поддерживаемый формат или снимите выбор этого аккаунта, чтобы сохранить материал.');
    const base = unassigned || drafts[0];
    const format = base.formatKey;
    const materialTitle = title.trim() || stripHtmlValidation('normal', drafts[0].content.body, true).replace(/\s+/g,' ').trim().slice(0,120) || 'Публикация';
    let owner = materialId.current;
    const original = owner ? await request('/content/' + owner) : null;
    if (original && item && (original.version !== item.version || original.scheduled?.id!==item.scheduled?.id ||
        original.scheduled?.version!==item.scheduled?.version))
      throw new Error('Материал изменился в другом окне. Ваш текст остаётся в редакторе; обновите данные и сравните редакции.');
    const command=item?.scheduled;
    if (staleCommand) throw new Error('Публикация уже изменилась. Откройте её заново из «Контента».');
    if (command && !returnToDraft) throw new Error('Сначала верните публикацию в черновик.');
    if (!owner) {
      const created = await request('/content','POST',{type:'SOCIAL',format,title:materialTitle},createKey.current);
      owner = created.id;
      materialId.current = owner;
    }
    const bound: {clientId:string;platformKey:string|null;formatKey:string;integrationId:string|null;overrides:Content}[] = [];
    const layout: string[][] = [];
    const draftIds = new Map<string,string>();
    const frozen = new Map<string, NonNullable<Content['media']>>();
    const assets = new Map<string,string>();
    const pdfs=[...new Set(drafts.flatMap(d=>articlePdfIds(d.article||[])))];
    for (const draft of drafts) {
      const media = await freeze(owner!, draft.pictures, assets);
      frozen.set(draft.key,media);
      const group = draft.targets.map(t=>t.clientId);
      const storySource = draft.formatKey==='story' && !!draft.content.body && !!draft.targets.length;
      if ((!draft.targets.length && draft!==unassigned) || storySource) {
        const clientId = draft.draftId || id();
        draftIds.set(draft.key,clientId);
        group.unshift(clientId);
        bound.push({clientId,platformKey:null,integrationId:null,formatKey:draft.formatKey,
          overrides:{...draft.content,settings:withFileDetails(draft.content.settings||{},draft.pictures),media}});
      }
      layout.push(group);
      const postTitle = publicationTitle(draft);
      const caption = socialCaption(draft);
      const article=remapArticle(draft.article||[],draft.pictures,media.map(m=>({id:m.assetVersionId,path:''})),true);
      for (const t of draft.targets) {
        const targetSettings = withFileDetails(t.platformKey==='telegram' && accounts.data?.some(a=>a.integrationId===t.integrationId && a.telegramBot)
          ? telegramPostSettings(draft,t.settings) : t.settings,draft.pictures);
        if (targetSettings.bttyVideoCovers) {
          targetSettings.bttyVideoCovers=Object.fromEntries(draft.pictures.flatMap((p,index)=>{
            const cover=targetSettings.bttyVideoCovers[p.id];
            return cover ? [[media[index].assetVersionId,cover]] : [];
          }));
        }
        const wordpress=t.platformKey==='wordpress'&&draft.formatKey==='post';
        if(wordpress){
          const details=wordpressPhotoDetails(article,media);
          if(details.length)targetSettings.bttyPhotoDetails=details;
          else delete targetSettings.bttyPhotoDetails;
        }
        const title = hasPublicationTitle(t) ? postTitle : t.title;
        if (hasPublicationTitle(t) && title!==undefined) targetSettings.title=title;
        if (draft.formatKey==='story') {
          delete targetSettings.bttyLinkPreview;
          delete targetSettings.bttyTelegram;
        }
        bound.push({
          clientId:t.clientId, platformKey:t.platformKey, formatKey:draft.formatKey, integrationId:t.integrationId||null,
          overrides:{...draft.content,body:wordpress
            ? wordpressArticleHtml(draft.content.body,article) : caption,title,settings:targetSettings,
            media:wordpress ? wordpressArticleMedia(article,media) : media},
        });
      }
    }
    const common = unassigned ? base.content : item?.common?.content || empty;
    const settings: Record<string,any> = unassigned ? withFileDetails(common.settings||{},base.pictures) : {...common.settings};
    if (rubric) settings.bttyRubric=rubric;
    else delete settings.bttyRubric;
    const savedSettings=original?.common?.content?.settings;
    const client=cardClient(original);
    const schedules={...savedSettings?.bttyCardSchedules};
    if (client && schedules[client] && bound.length>1) {
      if (plan) schedules[client]=plan;
      else delete schedules[client];
    } else {
      if (plan) settings.bttySchedule=plan;
      else delete settings.bttySchedule;
    }
    const retained=bound.filter(t=>schedules[t.clientId]).map(t=>[t.clientId,schedules[t.clientId]]);
    if (retained.length && bound.length>1) settings.bttyCardSchedules=Object.fromEntries(retained);
    else delete settings.bttyCardSchedules;
    const fields = drafts.map(({firstComment,commentStyle,location,locationPoint,attachments,article,pictures})=>firstComment || location || Object.keys(attachments||{}).length || article?.length
      ? {firstComment:firstComment||'',...(firstComment && commentStyle?{commentStyle}:{}),location:location||'',...(location && locationPoint ? {locationPoint} : {}),...attachments,
        ...(article?.length?{wordpressArticle:articleFields(article,pictures,pdfs)}:{})} : null);
    if (fields.some(Boolean)) settings.bttyEditorFields=fields;
    else delete settings.bttyEditorFields;
    if (bound.length || settings.bttyEditorFields) settings.bttyPostVersions = layout;
    else delete settings.bttyPostVersions;
    const oldFiles=Number(settings.bttyArticleFiles)||0;
    const sharedMedia=unassigned ? frozen.get(base.key)||[] : (common.media||[]).slice(0,oldFiles?-oldFiles:undefined);
    if(pdfs.length)settings.bttyArticleFiles=pdfs.length;
    else delete settings.bttyArticleFiles;
    const commonContent = {...common,settings,media:[...sharedMedia,...pdfs.map(assetVersionId=>({assetVersionId,cover:false}))]};
    // An empty editor alone doesn't establish an explicit override. Preserve
    // inheritance only when neither the saved nor the new content has media.
    for (const {clientId,overrides} of bound) {
      const previous = original?.publications.find((p:any)=>p.clientId===clientId);
      if (previous && previous.overrides?.media===undefined && !previous.content.media?.length &&
          !commonContent.media.length && !overrides.media?.length) {
        delete overrides.media;
      }
    }
    const latest = await request('/content/' + owner);
    if (original && (!sameDraft(original,latest) || original.common?.revisionId!==latest.common?.revisionId))
      throw new Error(
        'Во время загрузки файлов материал изменился. Сохранение остановлено; ваш текст остаётся в редакторе.'
      );
    await write('/content/' + owner, 'PATCH', {
      expectedVersion: latest.version,
      title: materialTitle,
      format,
      common: commonContent,
      destinations: bound,
      ...(command ? {returnToDraft:{commandId:command.id,expectedVersion:command.version}} : {}),
    });
    const fresh = await request('/content/' + owner);
    clearBackup();
    setItem(fresh);
    setTitle(materialTitle);
    setDirty(false);
    setContentChanged(false);
    // Frozen IDs replace temporary uploads only after a successful save.
    // Removing a photo during editing must keep the same editor and history.
    if(drafts.some(d=>d.article&&d.pictures.some(m=>!m.frozen)))setEditorGeneration(value=>value+1);
    setVersions(rows=>rows.map(v=>({
      ...v,
      draftId:draftIds.get(v.key),
      article:remapArticle(drafts.find(d=>d.key===v.key)?.article||[],v.pictures,(frozen.get(v.key)||[]).map(m=>({id:m.assetVersionId,path:''})),true),
      targets:v.targets.map(t=>{
        const saved=fresh.publications.find((p:any)=>p.clientId===t.clientId);
        return {...t,id:saved?.id,settings:t.settings.bttyVideoCovers
          ? {...t.settings,bttyVideoCovers:saved?.content?.settings?.bttyVideoCovers || {}} : t.settings};
      }),
      pictures:(frozen.get(v.key)||[]).map((m,index)=>({id:m.assetVersionId,path:url(m.assetVersionId,owner),frozen:true,
        mime:assetMime.current[m.assetVersionId] || v.pictures[index]?.mime,inspection:v.pictures[index]?.inspection,poster:v.pictures[index]?.poster,
        details:v.pictures[index]?.details,
        ...(v.pictures[index]?.document ? {document:v.pictures[index].document} : {}),
        ...(v.pictures[index]?.fileInfo ? {fileInfo:v.pictures[index].fileInfo} : {})})),
    })));
    setSelected(ids=>ids.filter(id=>fresh.publications.some((p:any)=>p.id===id&&isPublication(p))));
    if (!contentId) {
      window.history.replaceState(null, '', '/btty/content/' + owner);
    }
    return fresh;
  }
  const isPublication = (p: any) => !p.archived && p.kind !== 'COMMON' && p.platformKey !== null;
  const pubs = (item?.publications || []).filter(isPublication);
  const versionNumbers = new Map(versions.flatMap((v,index)=>v.targets.map(t=>[t.id,index+1] as const)));
  const versionLabel = (publicationId: string) => {
    const number = versionNumbers.get(publicationId);
    return versions.length > 1 && number ? 'Версия '+number+' · ' : '';
  };
  async function prepare(purpose: string, immediate?:{plan?:PostSchedule; telegram?:boolean}) {
    if(uploading)throw new Error('Дождитесь окончания загрузки файлов.');
    if (dirty && !immediate) throw new Error('Сначала сохраните изменения.');
    let fresh = await request('/content/' + materialId.current);
    const selection = immediate ? [] : selected;
    const chosen = fresh.publications.filter((p: any) => isPublication(p) && (!selection.length || selection.includes(p.id)));
    if (!chosen.length) throw new Error('Выберите хотя бы один канал.');
    if (['APPROVE', 'DISPATCH'].includes(purpose)) {
      for (const p of chosen) {
        if (!p.integrationId)
          throw new Error('Выберите аккаунт для каждой публикации.');
        const telegram = accounts.data?.some(a => a.integrationId === p.integrationId && a.telegramBot);
        const mode = telegram ? 'TELEGRAM' : 'FAKE';
        const recipientKey = telegram ? 'telegram:' + p.integrationId : 'fake:' + p.id;
        if (p.deliveryConfig?.mode !== mode || telegram && p.deliveryConfig.recipientKey !== recipientKey)
          await request(
            '/content/' + fresh.id + '/publications/' + p.id + '/target',
            'PATCH',
            {
              expectedVersion: p.version,
              expectedDeliveryVersion: p.deliveryVersion,
              integrationId: p.integrationId,
              target: telegram ? { mode, recipientKey } : {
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
    const schedule = (immediate ? immediate.plan : sendNow ? undefined : plan) || {when:'NOW',timeZone:zone};
    const overrides = purpose!=='DISPATCH' || immediate ? [] : chosen.filter((p:any)=>individual[p.id]).map((p:any)=>({
      publicationId:p.id,when:'SCHEDULE',at:resolveScheduleTime(individual[p.id],accountZones[p.id] || zone,offsets[p.id]),timeZone:accountZones[p.id] || zone,
    }));
    const v = await request('/review/preview', 'POST', {
      purpose,
      selection: selection.length || immediate?.telegram
        ? { kind: 'SELECTED', publicationIds: chosen.map((p:any)=>p.id) }
        : { kind: 'ALL_CURRENT_CONTENT', contentItemId: fresh.id },
      ...(purpose === 'DISPATCH'
        ? {
            schedule,
            plans: overrides,
          }
        : {}),
    });
    const members=await Promise.all(v.members.map(async(m:any)=>({...m,content:await request('/content/'+m.contentItemId+'/revisions/'+m.snapshot.revisionId)})));
    const draftOnly = new Set(fresh.publications.filter((p:any)=>p.platformKey===null).map((p:any)=>p.id));
    const excluded = v.excluded?.filter((e:any)=>!draftOnly.has(e.publicationId));
    const plans = purpose==='DISPATCH' ? members.map((member:any)=>
      overrides.find((p:any)=>p.publicationId===member.publicationId) || {...schedule,publicationId:member.publicationId}) : [];
    const prepared = { ...v,members,excluded,plans,purpose,key:id() };
    if (!immediate?.telegram) setPreview(prepared);
    return prepared;
  }
  function showCard(date:string,timeZone:string,dispatch?:string) {
    const view=new URLSearchParams(window.location.search).get('view')==='board' ? 'board' : 'day';
    const query=new URLSearchParams({view,date:localInput(date,timeZone).slice(0,10),zone:timeZone});
    if (dispatch) query.set('dispatch',dispatch);
    router.replace('/btty/cases?'+query);
  }
  const saveDraft = ():void=>void run(async()=>{
    const fromBoard=new URLSearchParams(window.location.search).get('view')==='board';
    const fresh=await save(true);
    if (item?.scheduled || fromBoard) showCard(plan?.at || fresh.updatedAt,plan?.timeZone || zone);
  },'Черновик сохранён');
  const saveTemplate = (done:(template:{id:string;title:string})=>void):void=>void run(async()=>{
    const source = dirty || !item ? await save() : item;
    const title = ('Шаблон · '+source.title).slice(0,300);
    const copy = await write('/content/'+source.id+'/duplicate','POST',{expectedVersion:source.version,title});
    done({id:copy.id,title:source.title});
  },'Шаблон сохранён');
  const useTemplate = (template:{id:string;title:string}):void=>void run(async()=>{
    const source = await request('/content/'+template.id);
    const copy = await write('/content/'+source.id+'/duplicate','POST',{expectedVersion:source.version,title:template.title});
    window.location.assign('/btty/content/'+copy.id);
  },'Создан черновик из шаблона');
  const openHistory = ():void=>void run(async()=>{
    const [delivery,editorial] = await Promise.all([request('/content/'+materialId.current+'/delivery-history'),request('/content/'+materialId.current+'/history')]);
    setHistory(delivery);
    setRevisions(editorial.revisions);
    setTab('history');
  });
  function deliveryIssue(mode:'review'|'publish'|'schedule') {
    const chosen = versions.filter(v=>v.targets.length);
    if (!chosen.length) return noRecipientsMessage;
    if (mode==='schedule' && plan && Date.parse(plan.at)<=Date.now())
      return 'Выберите дату и время публикации в будущем.';
    for (const version of chosen) {
      const checks = versionChecks(version,accounts.data||[],mediaSizes);
      if (!version.pictures.length && !checks.counter.text.trim() && !(version.targets.every(t=>t.platformKey==='telegram') &&
          (version.attachments?.poll || version.locationPoint || version.attachments?.repost)))
        return version.formatKey==='story' ? 'Добавьте фото или видео для Story.' : 'Добавьте текст или медиа перед согласованием.';
      const problem = checks.formatWarnings[0] || checks.textWarnings[0] || checks.mediaWarnings.find(w=>w.tone==='danger');
      if (problem) return problem.message;
    }
  }
  const targets = versions.flatMap(v=>v.targets);
  const telegram = targets.some(t=>accounts.data?.some(a=>a.integrationId===t.integrationId && a.telegramBot));
  const openDelivery = (mode:'review'|'publish'|'schedule')=>{
    const disconnected = targets.some(t=>!accounts.data?.some(a=>a.integrationId===t.integrationId));
    const issue = deliveryIssue(mode) || (disconnected ? 'Выберите подключённый канал.'
      : telegram && targets.length!==1 ? 'Для отправки в Telegram выберите один канал.'
      : mode==='schedule' && !plan ? 'Выберите дату и время публикации.'
      : telegram && mode==='schedule' && (plan?.repeat || plan?.deleteAt)
      ? 'Для Telegram выберите дату и время без повторов и удаления.' : undefined);
    setActionNotice(undefined);
    setDeliveryNotice(issue);
    if (issue) return;
    void run(async()=>{
      const command=item?.scheduled;
      if (command && mode!=='review' && !contentChanged && telegram && targets[0]?.id===command.publicationId) {
        const action=mode==='schedule' ? 'reschedule' : 'publish-now';
        const updated=await request('/dispatch/'+command.id+'/'+action,'POST',{
          expectedVersion:command.version,key:id(),
          ...(mode==='schedule' && plan ? {at:plan.at,timeZone:plan.timeZone} : {}),
        });
        clearBackup();
        setDirty(false);
        showCard(updated.scheduledAt,updated.timeZone,updated.id);
        return;
      }
      const source = dirty || !item || command ? await save(true) : item;
      const ready = source.publications.filter(isPublication).every((p:any)=>p.editorialStatus==='APPROVED' && p.activeApprovalId);
      setSendNow(mode==='publish');
      setSelected([]);
      setIndividual({});
      setOffsets({});
      setAccountZones({});
      if (telegram && mode!=='review') {
        const approval = await prepare('APPROVE',{telegram:true});
        await publishTelegram(approval, targets[0].integrationId, mode==='schedule' ? plan : undefined);
      } else if (mode!=='review' && ready) {
        await prepare('DISPATCH',{plan:mode==='schedule' ? plan : undefined});
      } else {
        setTab('delivery');
      }
    },'');
  };
  async function publishTelegram(approval:any, integrationId:string, schedule?:PostSchedule) {
    const member = approval.members[0];
    if (member?.snapshot?.target?.mode!=='TELEGRAM' || approval.members.length!==1 ||
        member.snapshot.integrationId!==integrationId) {
      throw new Error('Проверьте выбранный канал и повторите подготовку публикации.');
    }
    await request('/review/confirm','POST',{token:approval.token,key:approval.key});
    const dispatch = await request('/review/preview','POST',{
      purpose:'DISPATCH',selection:{kind:'SELECTED',publicationIds:[member.publicationId]},
      schedule:schedule || {when:'NOW',timeZone:zone},
    });
    if (dispatch.members?.length!==1 || dispatch.members[0].hash!==member.hash) {
      throw new Error('Публикация изменилась. Проверьте текст и канал перед отправкой.');
    }
    const result = await request('/dispatch/telegram/confirm','POST',{token:dispatch.token,key:id()});
    const command = result.commands[0];
    showCard(command.scheduledAt,command.timeZone,command.id);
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
  const loadFailed = !prepared && (loaded.error || mediaState.error || accounts.error || (!role && error));
  const opening = tab==='edit' && !opened && !loadFailed && item?.type!=='ARTICLE';
  return (
    <BttyNativeLocale><section onClickCapture={flushAll} onPointerDownCapture={flushAll} onKeyDownCapture={flushAll}
      onLoadCapture={measureThumbnail} onLoadedMetadataCapture={measureThumbnail}
      onInputCapture={flushAll} className="b-social-page b-stack" data-mobile-pane={mobilePane} data-side-mode={sideMode} data-side-collapsed={sideCollapsed}
      data-opening={opening} aria-busy={opening}>
      <h1 className="sr-only">{item ? 'Публикация' : 'Новая публикация'}</h1>
      {!opening && topActions && createPortal(<SocialHeaderControls mode={sideMode} collapsed={sideCollapsed}
        onMode={mode=>{setSideMode(mode);setSideCollapsed(false);setMobilePane('preview');setTab('edit');}}
        onCollapse={()=>{setSideCollapsed(!sideCollapsed);setMobilePane(sideCollapsed?'preview':'editor');}} />, topActions)}
      {opening && <div className="b-social-opening" role="status"><span className="sr-only">Загрузка редактора…</span></div>}
      {(tab!=='edit' || loadFailed) && <><LoadState {...loaded} /><LoadState {...mediaState} /><LoadState {...accounts} /></>}
      {item?.type === 'ARTICLE' ? (
        <Link href={'/btty/cases/' + item.caseId + '?tab=article'}>
          Открыть редактор статьи
        </Link>
      ) : (
        <>
          {tab === 'edit' && prepared && (
            <SocialPreviewColumns empty={!versions.some(v=>v.targets.length)} collapsed={sideCollapsed}>
              <div className="b-social-edit-area">
                <div className="b-social-compose-stack">
                  {beforeRestore && <section className="b-social-notice b-social-backup" data-tone="info" role="status">
                    <p>Резервная копия восстановлена!</p>
                    <button type="button" disabled={busy||uploading} onClick={rollback}>Откат</button>
                    <button type="button" aria-label="Закрыть уведомление" onClick={()=>setBeforeRestore(undefined)}>
                      <SocialToolIcon name="quickPlus"/>
                    </button>
                  </section>}
                  {(!contentId || item) && versions.map((version,index)=><SocialVersionEditor key={editorGeneration+':'+version.key}
                    onReady={opened ? undefined : ()=>setReadyVersions(keys=>[...keys,version.key])}
                    showAccountNotice={deliveryNotice!==noRecipientsMessage}
                    uploadPdf={uploadPdf}
                    changeCover={(id,file)=>void changeCover(version.key,id,file)}
                    uploadDocuments={(files,visual)=>void uploadDocuments(version.key,files,visual)}
                    version={version} number={index+1} accounts={accounts.data||[]} sizes={mediaSizes} quickCommands={quickCommands}
                    readOnly={!writable||busy} disabled={!writable||busy||uploading} flushers={flushers} snapshots={snapshots}
                    update={change=>updateVersion(version.key,change)}
                    selectAccounts={(selection,checked)=>selectAccounts(version,selection,checked)}
                    duplicate={versions.length>1?()=>duplicateVersion(version.key):undefined}
                    remove={versions.length>1?()=>removeVersion(version.key):undefined}/>)}
                  <LoadState {...loaded} />
                  <LoadState {...accounts} />
                  <WriteOnly>
                    <SocialPostActions scope={quickCommands.scope} telegram={telegram} disabled={busy||uploading||!!contentId&&!item||staleCommand}
                      rubric={rubric} selectRubric={value=>{setRubric(value);edit();}}
                      plan={plan} zone={zone} saveDraft={saveDraft} saveTemplate={saveTemplate} useTemplate={useTemplate}
                      canUseTemplate={!dirty && !item} selectPlan={value=>{setPlan(value);edit(true);}}
                      deliveryNotice={staleCommand ? 'Публикация уже изменилась. Откройте её заново из «Контента».' :
                        deliveryNotice || actionNotice || (backupError ? 'Резервная копия недоступна. Сохраните пост в черновик.' : undefined)}
                      success={!!actionNotice && !deliveryNotice && !error}
                      schedule={()=>openDelivery('schedule')}
                      publish={()=>openDelivery('publish')} review={()=>openDelivery('review')} history={item?openHistory:undefined}>
                      <button className="b-social-add-version" type="button" disabled={busy||uploading||!!contentId&&!item}
                        onClick={()=>duplicateVersion(versions[versions.length-1].key)}>
                        <BttyIcon name="plus"/>Версия поста
                      </button>
                    </SocialPostActions>
                  </WriteOnly>
                  {!writable && item && <button type="button" className="b-social-cta" onClick={openHistory}>История</button>}
                  <span className="sr-only" role="status">{dirty ? 'Не сохранено' : item ? 'Сохранено' : 'Черновик'}</span>
              </div>
              </div>
              <aside className="b-social-preview-panel b-stack" id="b-social-right-panel"
                aria-label={sideMode==='discussion'?'Обсуждение':'Предпросмотр публикации'} data-preview-mode={previewMode}>
                <div className="b-social-preview-content" hidden={sideMode!=='preview'}>
                  <header className="b-social-preview-head"><h2>Предпросмотр</h2>
                    <div role="group" aria-label="Режим предпросмотра">
                      <button type="button" aria-pressed={previewMode==='mobile'} onClick={()=>setPreviewMode('mobile')}>Мобильный</button>
                      <button type="button" aria-pressed={previewMode==='desktop'} onClick={()=>setPreviewMode('desktop')}>Настольный</button>
                    </div>
                  </header>
                  {versions.flatMap(version=>version.targets.map(target=><AccountPreview key={target.clientId}
                    target={target} version={version} previewMode={previewMode} timestamp={item?.createdAt}
                    account={accounts.data?.find(a=>a.integrationId===target.integrationId)}/>))}
                </div>
                <section className="b-social-discussion" hidden={sideMode!=='discussion'} aria-label="Обсуждение материала">
                  <h2>Обсуждение</h2>
                  <p className="b-muted">Пока нет сообщений.</p>
                </section>
              </aside>
            </SocialPreviewColumns>
          )}
          {tab === 'delivery' && (
            <div className="b-social-delivery b-stack">
              <Action secondary onClick={()=>setTab('edit')}>Вернуться к публикации</Action>
              <section className="b-home-panel b-stack b-social-review" aria-label="Согласование">
              <h2>Согласование</h2>
              <p className="b-muted">
                Согласование привязано к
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
                    {versionLabel(p.id)}{accounts.data?.find(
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
              {!pubs.some((p:any)=>accounts.data?.some(a=>a.integrationId===p.integrationId && a.telegramBot)) && <section className="b-home-panel b-stack b-social-planning" id="b-social-planning" aria-label="Планирование тестовых публикаций">
                <h2>Планирование</h2>
                <p>{!sendNow && plan ? 'Дата публикации · '+dateText(plan.at,plan.timeZone) : 'Отправка после подтверждения'}</p>
                {!sendNow && plan && scheduleDetails(plan) && <p>{scheduleDetails(plan)}</p>}
                <p className="b-muted">Только тестовая отправка. {selected.length ? 'Выбрано аккаунтов: ' + selected.length : 'Все подходящие аккаунты материала'}. Для отправки требуется действующее согласование.</p>
                <WriteOnly>
                <div className="b-social-account-times b-stack">
                  {pubs.filter((p:any)=>!selected.length || selected.includes(p.id)).map((p:any)=><section className="b-social-plan b-stack" key={p.id}>
                    <strong>{versionLabel(p.id)}{accounts.data?.find(a=>a.integrationId===p.integrationId)?.name || p.platformKey}</strong>
                    <Field label="Индивидуальная дата и время"><ScheduleTime value={individual[p.id] || ''} zone={accountZones[p.id] || zone} resolved={offsets[p.id]}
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
              </section>}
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
                    {c.status === 'UNKNOWN' && c.partialCount
                      ? 'Опубликовано частично · сообщений в Telegram — '+c.partialCount
                      : c.status === 'UNKNOWN'
                      ? 'UNKNOWN · требуется проверка результата'
                      : c.mode === 'TELEGRAM' && c.status === 'SENT'
                      ? 'Опубликовано в Telegram · ' + (c.channelName || 'Канал')
                      : c.mode === 'TELEGRAM' && c.status === 'READY'
                      ? 'Запланировано · ' + (c.channelName || 'Telegram')
                      : c.status === 'SENT'
                      ? 'TEST · тест выполнен'
                      : c.status}
                  </strong>
                  {c.telegramActions?.map((a:any)=><p key={a.action}>{telegramActionLabel(a)}</p>)}
                  <p>
                    {dateText(c.scheduledAt)} · {c.timeZone} ·{' '}
                    {c.errorCode ? errorText(422,c.errorCode) : ''}
                    {c.retryAt && ' · Повторная отправка возможна после '+dateText(c.retryAt)}
                  </p>
                  {c.mode === 'TELEGRAM' && (c.status === 'SENT' || c.partialCount) && c.attempts?.[0]?.remoteUrl && (
                    <a className="b-a-textlink" href={c.attempts[0].remoteUrl} target="_blank" rel="noopener noreferrer">
                      Открыть публикацию в Telegram
                    </a>
                  )}
                  {c.mode === 'TELEGRAM' && c.status === 'READY' && writable &&
                    <Action secondary disabled={busy} onClick={()=>void run(async()=>{
                      await request('/dispatch/'+c.id+'/cancel','POST',{expectedVersion:c.version,key:id()});
                      setHistory(await request('/content/'+materialId.current+'/delivery-history'));
                    },'Расписание отменено')}>Отменить планирование</Action>}
                  {c.effect && <>
                    <p>{scheduleDetails(c.effect.plan)}{c.effect.plan.repeat && ' · Следующий повтор '+dateText(c.effect.dueAt,c.timeZone)}</p>
                    {writable && <Action secondary disabled={busy} onClick={()=>void run(async()=>{
                      await request('/dispatch/'+c.id+'/cancel','POST',{expectedVersion:c.version,key:id()});
                      setHistory(await request('/content/'+materialId.current+'/delivery-history'));
                    },'Расписание отменено')}>
                      {c.status==='SENT' ? c.effect.plan.repeat ? 'Остановить повторы' : 'Отменить удаление' : 'Отменить планирование'}
                    </Action>}
                  </>}
                  {history.events?.filter((e:any)=>e.details?.commandId===c.id && [
                    'FAKE_PUBLICATION_DELETED','FAKE_PUBLICATION_REPEATED','FAKE_SCHEDULE_CANCELLED','FAKE_SCHEDULE_BLOCKED',
                  ].includes(e.action)).map((e:any)=><p key={e.id}>
                    {e.action==='FAKE_PUBLICATION_DELETED' ? 'Публикация удалена' :
                      e.action==='FAKE_PUBLICATION_REPEATED' ? 'Повтор № '+e.details.number :
                      e.action==='FAKE_SCHEDULE_CANCELLED' ? 'Расписание отменено' : 'Расписание остановлено'}
                    {' · '}{dateText(e.createdAt,c.timeZone)}
                  </p>)}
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
            {error && <SocialNotice tone="danger">{error}</SocialNotice>}
            {preview.members?.map((m: any) => (
              <div key={m.publicationId}>
                {versionLabel(m.publicationId)}
                {accounts.data?.find(
                  (a) => a.integrationId === m.snapshot?.integrationId
                )?.name || m.snapshot?.platform}{' '}
                · редакция {m.version}
                {m.snapshot.telegram ? (
                  <>
                    <p>{m.snapshot.telegram.username ? '@'+m.snapshot.telegram.username : m.snapshot.telegram.title}</p>
                    <RichPreview body={m.snapshot.telegram.text} format={m.snapshot.telegram.parseMode} telegramSpoilers />
                    {m.snapshot.telegram.plan?.length>1 && <p>Порядок отправки · {m.snapshot.telegram.plan.map((step:any)=>
                      step.method==='sendPoll' ? 'Опрос' : step.method==='sendVenue' || step.method==='sendLocation' ? 'Геопозиция' :
                      step.method==='forwardMessage' ? 'Репост' : step.count===0 ? 'Текст' : step.count===1 ? 'Одно вложение' : 'Альбом из '+step.count).join(' → ')}</p>}
                    {m.snapshot.telegram.extras?.button && <p>Кнопки публикации</p>}
                    {m.snapshot.telegram.extras?.poll && <p>{m.snapshot.telegram.extras.poll.question}</p>}
                    {m.snapshot.telegram.extras?.location && <p>{m.snapshot.telegram.extras.location}</p>}
                    {m.snapshot.telegram.extras?.firstComment && <p>Первый комментарий · {m.snapshot.telegram.extras.firstComment}</p>}
                    {m.snapshot.telegram.pin && <p>Закрепить после публикации</p>}
                    {m.snapshot.telegram.silent && <p>Без звука</p>}
                  </>
                ) : m.content?.body && (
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
                {p.when === 'NOW' ? 'Сейчас' : dateText(p.at,p.timeZone)} · {p.timeZone}
                {scheduleDetails(p) && <><br/>{scheduleDetails(p)}</>}
              </p>
            ))}
            <Action
              disabled={busy}
              onClick={() => void run(confirm, 'Действие записано в историю')}
            >
              {preview.purpose === 'DISPATCH' ? 'Подтвердить тестовую отправку' : 'Подтвердить'}
            </Action>
          </div>
        </Dialog>
      )}
    </section></BttyNativeLocale>
  );
}
