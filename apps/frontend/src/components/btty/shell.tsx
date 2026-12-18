'use client';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { OrganizationSelector } from '@gitroom/frontend/components/layout/organization.selector';
import ModeComponent from '@gitroom/frontend/components/layout/mode.component';
import NotificationComponent from '@gitroom/frontend/components/notifications/notification.component';
import { useMenuItem } from '@gitroom/frontend/components/layout/top.menu';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { BttyProvider, useBtty } from './api';
import { BttyIcon } from './icons';
import { BttyNavigation, BttyBreadcrumbs, isBttyRoute } from './navigation';
import { allowWorkspaceReload, confirmWorkspaceChange } from './unsaved';

export function BttyShell({ children }: { children: React.ReactNode }) {
  const user = useUser();
  return (
    <div className="btty b-pmp b-shell-root" lang="ru">
      <BttyProvider key={user?.orgId}>
        <ShellBody>{children}</ShellBody>
      </BttyProvider>
    </div>
  );
}
function ShellBody({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(),
    user = useUser(),
    { busy } = useBtty();
  const { billingEnabled } = useVariables(),
    { all } = useMenuItem();
  const [open, setOpen] = useState(false),
    sidebar = useRef<HTMLElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    setOpen(false);
  }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebar.current?.querySelector<HTMLElement>('button')?.focus();
    const keys = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        return;
      }
      if (e.key !== 'Tab') return;
      const nodes = Array.from(
        sidebar.current?.querySelectorAll<HTMLElement>(
          'a[href],button:not(:disabled),select:not(:disabled),summary'
        ) || []
      ).filter((n) => n.getClientRects().length);
      const first = nodes[0],
        last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', keys);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener('keydown', keys);
      if (previous?.isConnected) previous.focus();
    };
  }, [open]);
  // Same menu source and role/billing conditions as native Postiz; server remains authority.
  const nativeItems = all.filter(
    (n) =>
      !isBttyRoute(n.path) &&
      !n.hide &&
      (!n.requireBilling || billingEnabled) &&
      (!n.role || n.role.includes(user?.role!)) &&
      !(n.path === '/billing' && user?.isLifetime)
  );
  return (
    <div className="b-shell">
      {open && (
        <div
          className="b-shell-scrim"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}
      <aside
        ref={sidebar}
        className={'b-shell-sidebar' + (open ? ' is-open' : '')}
        aria-label="Меню Бэтти"
        role={open ? 'dialog' : undefined}
        aria-modal={open ? true : undefined}
      >
        <div className="b-shell-brand-row">
          <Link
            className="b-shell-brand"
            href="/btty"
            aria-label="Бэтти — главная"
          >
            <span>
              <BttyIcon name="leaf" />
            </span>
            <b>бэтти</b>
          </Link>
          <button
            className="b-shell-icon b-shell-close"
            aria-label="Закрыть меню"
            onClick={() => setOpen(false)}
          >
            <BttyIcon name="close" />
          </button>
        </div>
        <OrganizationSelector
          btty
          disabled={busy}
          beforeChange={confirmWorkspaceChange}
          beforeReload={allowWorkspaceReload}
        />
        <BttyNavigation pathname={pathname} />
        <details className="b-shell-native">
          <summary>
            <BttyIcon name="more" />
            <span>Функции Postiz</span>
          </summary>
          <nav aria-label="Функции Postiz">
            {nativeItems.map((n) => (
              <Link
                href={n.path}
                key={n.path}
                {...(n.path.startsWith('http')
                  ? { target: '_blank', rel: 'noopener noreferrer' }
                  : {})}
              >
                {n.name}
              </Link>
            ))}
          </nav>
        </details>
        <p className="b-shell-safety">Реальные отправки выключены</p>
      </aside>
      <div className="b-shell-workarea">
        <header className="b-shell-topbar">
          <button
            ref={trigger}
            className="b-shell-icon b-shell-menu"
            aria-label="Открыть меню"
            aria-expanded={open}
            onClick={() => setOpen(true)}
          >
            <BttyIcon name="menu" />
          </button>
          <BttyBreadcrumbs pathname={pathname} />
          <div className="b-shell-tools">
            <span className="b-pmp-mode">
              <ModeComponent />
              <span className="b-pmp-day">
                <BttyIcon name="sun" />
              </span>
              <span className="b-pmp-night">
                <BttyIcon name="moon" />
              </span>
            </span>
            <span className="b-pmp-bell">
              <NotificationComponent />
              <BttyIcon name="bell" />
            </span>
          </div>
        </header>
        <main className="b-shell-content" id="btty-content">
          {children}
        </main>
      </div>
      <BttyNavigation pathname={pathname} mobile />
    </div>
  );
}
