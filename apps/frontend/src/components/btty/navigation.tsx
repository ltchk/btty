'use client';
import React from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BttyIcon, BttyIconName } from './icons';
export const isBttyRoute = (path: string) =>
  path === '/btty' || path.startsWith('/btty/');
// Native Postiz routes remain available through their BTTY sections.
export const bttyNavigation: {
  href: string;
  label: string;
  icon: BttyIconName;
}[] = [
  { href: '/btty', label: 'Главная', icon: 'home' },
  { href: '/btty/cases', label: 'Контент', icon: 'cases' },
  { href: '/btty/review', label: 'Согласование', icon: 'review' },
  { href: '/btty/calendar', label: 'Календарь', icon: 'calendar' },
  { href: '/btty/media', label: 'Медиатека', icon: 'media' },
  { href: '/btty/channels', label: 'Каналы', icon: 'channels' },
  { href: '/btty/settings', label: 'Настройки', icon: 'settings' },
];
export const activeNavigation = (path: string, href: string) =>
  (href === '/btty/cases' && path.startsWith('/btty/content/')) ||
  path === href ||
  (href !== '/btty' && path.startsWith(href + '/'));
export const contentSections = {
  all:'Все публикации', draft:'Черновики', template:'Шаблоны', step:'Этапы', trash:'Корзина',
};
function ContentSections() {
  const section = useSearchParams()?.get('section') || 'all';
  return <div className="b-content-links">
    {Object.entries(contentSections).map(([key,label])=><Link key={key}
      href={key==='all' ? '/btty/cases' : '/btty/cases?section='+key}
      aria-current={section===key ? 'page' : undefined}>{label}</Link>)}
  </div>;
}
export function BttyNavigation({
  pathname,
  mobile = false,
}: {
  pathname: string;
  mobile?: boolean;
}) {
  const rows = mobile
    ? bttyNavigation.filter((n) =>
        ['/btty', '/btty/cases', '/btty/review', '/btty/calendar'].includes(
          n.href
        )
      )
    : bttyNavigation;
  return (
    <nav
      className={mobile ? 'b-shell-bottom' : 'b-shell-nav'}
      aria-label={mobile ? 'Мобильная навигация' : 'Основная навигация'}
    >
      {rows.map((n) => <React.Fragment key={n.href}>
        <Link
          href={n.href}
          aria-current={activeNavigation(pathname, n.href) ? 'page' : undefined}
          title={n.label}
        >
          <BttyIcon name={n.icon} />
          <span>{n.label}</span>
        </Link>
        {!mobile && n.href==='/btty/cases' && pathname===n.href &&
          <React.Suspense fallback={null}><ContentSections/></React.Suspense>}
      </React.Fragment>)}
    </nav>
  );
}
export function BttyBreadcrumbs({ pathname }: { pathname: string }) {
  const detail = pathname.startsWith('/btty/cases/');
  const item = bttyNavigation.find((n) => activeNavigation(pathname, n.href));
  return (
    <nav className="b-shell-crumbs" aria-label="Путь страницы">
      {detail ? (
        <>
          <Link href="/btty/cases">Контент</Link>
          <BttyIcon name="chevron" />
          <span aria-current="page">Карточка материала</span>
        </>
      ) : (
        <span aria-current="page">{item?.label || 'Бэтти'}</span>
      )}
    </nav>
  );
}
