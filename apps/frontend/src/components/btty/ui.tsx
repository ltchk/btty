'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Button } from '@gitroom/react/form/button';
import { BttyProvider, useBtty } from './api';
import './btty.css';
import { getTimezone } from '@gitroom/frontend/components/layout/set.timezone';
export const platforms: Record<string, string> = {
  wordpress: 'WordPress',
  telegram: 'Telegram',
  vk: 'ВКонтакте',
  ok: 'Одноклассники',
  dzen: 'Дзен',
  max: 'MAX',
  instagram: 'Instagram',
  tiktok: 'TikTok',
};
export const reviewLabels: Record<string, string> = {
  DRAFT: 'Черновик',
  IN_REVIEW: 'На согласовании',
  APPROVED: 'Одобрено',
  CHANGES_REQUESTED: 'На доработке',
};
export const freshnessLabels: Record<string, string> = {
  CURRENT: 'Актуальна',
  NEEDS_SYNC: 'Нужна синхронизация',
  SYNCING: 'Синхронизируется',
  SYNCED: 'Актуальна после проверки',
  NEEDS_REVIEW: 'Нужна проверка',
  CONFLICT: 'Конфликт изменений',
  ERROR: 'Ошибка синхронизации',
};
export const deliveryLabels: Record<string, string> = {
  STARTED: 'Попытка выполняется',
  READY: 'Запланирована',
  EXECUTING: 'Попытка началась',
  SENT: 'Тестовая отправка выполнена',
  FAILED_SAFE: 'Отказ без публикации',
  UNKNOWN: 'Результат неизвестен',
  BLOCKED: 'Отправка заблокирована',
  CANCELLED: 'Отменена',
  MANUAL_RECORDED: 'Отмечено вручную',
};
export const dateText = (value?: string | null, zone = getTimezone()) => {
  if (!value) return 'Не указана';
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      timeZone: value.length === 10 ? 'UTC' : zone,
      dateStyle: 'medium',
      timeStyle: value.length > 10 ? 'short' : undefined,
    }).format(new Date(value.length === 10 ? value + 'T12:00:00Z' : value));
  } catch {
    return 'Дата недоступна';
  }
};
export const freshnessState = (p: any) =>
  p.fresh
    ? p.syncStatus === 'SYNCED'
      ? 'SYNCED'
      : 'CURRENT'
    : ['CURRENT', 'SYNCED'].includes(p.syncStatus)
    ? 'NEEDS_SYNC'
    : p.syncStatus;
export function Action(props: React.ComponentProps<typeof Button>) {
  return (
    <Button {...props} className={'b-button ' + (props.className || '')} />
  );
}
export function Panel({
  title,
  children,
  className = '',
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={'b-panel ' + className}>
      {title && <h2>{title}</h2>}
      {children}
    </section>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="b-field">
      <span>{label}</span>
      {children}
    </label>
  );
}
export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="b-empty">{children}</div>;
}
export function LoadState({
  error,
  loading,
  reload,
}: {
  error: string;
  loading: boolean;
  reload: () => unknown;
}) {
  return error ? (
    <div role="alert" className="b-alert b-danger">
      {error}
      <Action secondary onClick={() => reload()}>
        Повторить загрузку
      </Action>
    </div>
  ) : loading ? (
    <p role="status" className="b-muted">
      Загрузка…
    </p>
  ) : null;
}
export function Status({
  value,
  group,
}: {
  value: string;
  group: 'review' | 'freshness' | 'delivery';
}) {
  const labels = {
    review: reviewLabels,
    freshness: freshnessLabels,
    delivery: deliveryLabels,
  }[group];
  return (
    <span
      className={
        'b-badge ' +
        (['APPROVED', 'CURRENT', 'SYNCED', 'MANUAL_RECORDED'].includes(value)
          ? 'b-good'
          : ['UNKNOWN', 'CONFLICT', 'ERROR', 'FAILED_SAFE', 'BLOCKED'].includes(
              value
            )
          ? 'b-bad'
          : '')
      }
    >
      {labels[value] || 'Не отправлялась'}
    </span>
  );
}
export function WriteOnly({ children }: { children: React.ReactNode }) {
  const { role } = useBtty();
  return ['ADMIN', 'SUPERADMIN'].includes(role) ? <>{children}</> : null;
}
export function BttyShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const nav = [
    ['/btty', 'Обзор'],
    ['/btty/cases', 'Объекты'],
    ['/btty/review', 'Согласование'],
    ['/btty/calendar', 'Календарь'],
    ['/media', 'Медиатека'],
    ['/btty/channels', 'Каналы'],
    ['/settings', 'Настройки'],
  ];
  return (
    <main className="btty" lang="ru">
      <header className="b-heading">
        <div>
          <span className="b-eyebrow">БЭТТИ · РЕДАКЦИЯ</span>
          <p className="b-muted">Одна статья. Все площадки.</p>
        </div>
        <Link className="b-link" href="/launches">
          Календарь Postiz ↗
        </Link>
      </header>
      <nav className="b-nav" aria-label="Разделы Бэтти">
        {nav.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={
              (href === '/btty' ? pathname === href : pathname.startsWith(href))
                ? 'page'
                : undefined
            }
          >
            {label}
          </Link>
        ))}
      </nav>
      <BttyProvider>{children}</BttyProvider>
    </main>
  );
}
