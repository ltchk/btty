'use client';
import './project-shell.css';
import '../../../public/btty-brand/brand.css';
import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useUser } from '@gitroom/frontend/components/layout/user.context';
import { useOrganizationSelection } from '@gitroom/frontend/components/layout/organization.selector';
import ModeComponent from '@gitroom/frontend/components/layout/mode.component';
import { PublicationNotifications } from './publication-notifications';
import { useMenuItem } from '@gitroom/frontend/components/layout/top.menu';
import { useVariables } from '@gitroom/react/helpers/variable.context';
import { BttyProvider, useBtty } from './api';
import { BttyIcon } from './icons';
import { BttyNavigation, BttyBreadcrumbs, isBttyRoute } from './navigation';
import { allowWorkspaceReload, confirmWorkspaceChange } from './unsaved';
import { Dialog } from './dialog';
import { Action, Field, WriteOnly } from './ui';
import { SocialWorkspaceHeader } from './social-header';

type Drawer = 'projects' | 'menu';
type PanelPreferences = { projectsExpanded: boolean; menuCompact: boolean };
const defaultPanels: PanelPreferences = {
  projectsExpanded: false,
  menuCompact: false,
};
const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => Array.from(word)[0] || '')
    .join('')
    .toLocaleUpperCase('ru');

export function BttyShell({ children }: { children: React.ReactNode }) {
  const user = useUser();
  return (
    <div className="btty b-pmp b-shell-root b-project-shell" lang="ru">
      <BttyProvider key={user?.orgId}>
        <ShellBody>{children}</ShellBody>
      </BttyProvider>
    </div>
  );
}

function ShellBody({ children }: { children: React.ReactNode }) {
  const pathname = usePathname(),
    user = useUser(),
    { busy, role } = useBtty();
  const { billingEnabled } = useVariables(),
    { all } = useMenuItem();
  const orgs = useOrganizationSelection({
    btty: true,
    disabled: busy,
    beforeChange: confirmWorkspaceChange,
    beforeReload: allowWorkspaceReload,
  });
  const [panels, setPanels] = useState(defaultPanels);
  const [drawer, setDrawer] = useState<Drawer | null>(null);
  const [creating, setCreating] = useState(false);
  const projectPanel = useRef<HTMLElement>(null),
    mainPanel = useRef<HTMLElement>(null);
  const preferencesKey = user?.id ? 'btty.panels.v1.' + user.id : null;

  useEffect(() => {
    if (!preferencesKey) return;
    try {
      const value = JSON.parse(localStorage.getItem(preferencesKey) || 'null');
      setPanels({
        projectsExpanded: value?.projectsExpanded === true,
        menuCompact: value?.menuCompact === true,
      });
    } catch {
      setPanels(defaultPanels);
    }
  }, [preferencesKey]);
  const toggle = (panel: keyof PanelPreferences) => {
    const next = { ...panels, [panel]: !panels[panel] };
    setPanels(next);
    if (preferencesKey) {
      try {
        localStorage.setItem(preferencesKey, JSON.stringify(next));
      } catch {}
    }
  };

  useEffect(() => setDrawer(null), [pathname]);
  useEffect(() => {
    if (!drawer) return;
    const sidebar =
      drawer === 'projects' ? projectPanel.current : mainPanel.current;
    const previous = document.activeElement as HTMLElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    sidebar?.querySelector<HTMLElement>('button')?.focus();
    const keys = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setDrawer(null);
      }
      if (event.key !== 'Tab') return;
      const nodes = Array.from(
        sidebar?.querySelectorAll<HTMLElement>(
          'a[href],button:not(:disabled),summary'
        ) || []
      ).filter(
        (node) =>
          node.getClientRects().length &&
          (node.matches('summary') || !node.closest('details:not([open])'))
      );
      const first = nodes[0],
        last = nodes.at(-1);
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    };
    const breakpoint = window.matchMedia?.('(max-width: 720px)');
    const onResize = () => {
      if (breakpoint && !breakpoint.matches) setDrawer(null);
    };
    breakpoint?.addEventListener('change', onResize);
    document.addEventListener('keydown', keys);
    return () => {
      document.body.style.overflow = overflow;
      breakpoint?.removeEventListener('change', onResize);
      document.removeEventListener('keydown', keys);
      if (previous?.isConnected && previous.getClientRects().length)
        previous.focus();
    };
  }, [drawer]);

  const nativeItems = all.filter(
    (n) =>
      !isBttyRoute(n.path) &&
      !n.hide &&
      (!n.requireBilling || billingEnabled) &&
      (!n.role || n.role.includes(user?.role!)) &&
      !(n.path === '/billing' && user?.isLifetime)
  );
  const hasProject = !orgs.data || orgs.data.length > 0;
  const canCreate = ['ADMIN', 'SUPERADMIN'].includes(role);
  const openCreate = () => {
    setDrawer(null);
    setCreating(true);
  };
  // A SOCIAL composer keeps the same project/session/provider boundary, but
  // never mounts either global navigation panel or changes saved preferences.
  if (hasProject && pathname.startsWith('/btty/content/')) {
    return <main className="b-social-workspace" id="btty-content">
      <SocialWorkspaceHeader project={orgs.current} />
      {orgs.error && <p className="b-alert" role="alert">{orgs.error}</p>}
      {children}
      <div className="b-social-theme-toggle"><ModeComponent /></div>
    </main>;
  }
  return (
    <div
      className={'b-shell' + (hasProject ? '' : ' no-project')}
      data-projects-expanded={panels.projectsExpanded}
      data-menu-compact={panels.menuCompact}
    >
      {drawer && (
        <div
          className="b-shell-scrim"
          onClick={() => setDrawer(null)}
          aria-hidden="true"
        />
      )}
      <aside
        ref={projectPanel}
        id="btty-project-panel"
        className={'b-project-rail' + (drawer === 'projects' ? ' is-open' : '')}
        aria-label="Проекты"
        role={drawer === 'projects' ? 'dialog' : undefined}
        aria-modal={drawer === 'projects' || undefined}
        inert={drawer === 'menu'}
      >
        <div className="b-project-panel-head">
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
            type="button"
            className="b-shell-icon b-shell-close"
            aria-label="Закрыть проекты"
            onClick={() => setDrawer(null)}
          >
            <BttyIcon name="close" />
          </button>
        </div>
        <nav
          className="b-project-list"
          id="btty-project-list"
          aria-label="Выбор проекта"
          aria-busy={orgs.isLoading || orgs.changing}
        >
          {orgs.data?.map((org) => (
            <button
              type="button"
              key={org.id}
              className="b-project-choice"
              aria-label={org.name}
              title={org.name}
              aria-pressed={org.id === user?.orgId}
              disabled={busy || orgs.changing}
              onClick={() => {
                if (org.id !== user?.orgId) void orgs.changeOrg(org, '/btty');
                else setDrawer(null);
              }}
            >
              <span className="b-project-avatar" aria-hidden="true">
                {initials(org.name)}
              </span>
              <span className="b-project-name">{org.name}</span>
            </button>
          ))}
          {canCreate && (
            <button
              type="button"
              className="b-project-choice"
              aria-label="Создать проект"
              title="Создать проект"
              disabled={busy || orgs.changing}
              onClick={openCreate}
            >
              <span className="b-project-avatar b-project-add">
                <BttyIcon name="plus" />
              </span>
              <span className="b-project-name">Создать проект</span>
            </button>
          )}
        </nav>
        {orgs.changing && (
          <span className="sr-only" role="status">
            Переключение проекта…
          </span>
        )}
        <div className="b-panel-controls">
          <button
            type="button"
            className="b-shell-icon"
            aria-controls="btty-project-list"
            aria-expanded={panels.projectsExpanded}
            aria-label={
              panels.projectsExpanded
                ? 'Свернуть панель проектов'
                : 'Развернуть панель проектов'
            }
            onClick={() => toggle('projectsExpanded')}
          >
            <BttyIcon name={panels.projectsExpanded ? 'arrow' : 'chevron'} />
          </button>
        </div>
      </aside>
      {hasProject && (
        <aside
          ref={mainPanel}
          id="btty-main-panel"
          className={'b-shell-sidebar' + (drawer === 'menu' ? ' is-open' : '')}
          aria-label="Меню Бэтти"
          role={drawer === 'menu' ? 'dialog' : undefined}
          aria-modal={drawer === 'menu' || undefined}
          inert={drawer === 'projects'}
        >
          <div className="b-main-panel-head">
            <span className="b-main-project" title={orgs.current?.name}>
              {orgs.current?.name}
            </span>
            <button
              type="button"
              className="b-shell-icon b-shell-close"
              aria-label="Закрыть меню"
              onClick={() => setDrawer(null)}
            >
              <BttyIcon name="close" />
            </button>
          </div>
          <div className="b-main-navigation" id="btty-main-navigation">
            <BttyNavigation pathname={pathname} />
            <details className="b-shell-native">
              <summary aria-label="Функции Postiz" title="Функции Postiz">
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
          </div>
          <div className="b-panel-controls">
            <button
              type="button"
              className="b-shell-icon"
              aria-controls="btty-main-navigation"
              aria-expanded={!panels.menuCompact}
              aria-label={
                panels.menuCompact
                  ? 'Развернуть основное меню'
                  : 'Свернуть основное меню'
              }
              onClick={() => toggle('menuCompact')}
            >
              <BttyIcon name={panels.menuCompact ? 'chevron' : 'arrow'} />
            </button>
          </div>
        </aside>
      )}
      <div className="b-shell-workarea" inert={!!drawer}>
        <header className="b-shell-topbar">
          <div className="b-mobile-workspace">
            {hasProject && (
              <button
                type="button"
                className="b-shell-icon b-shell-menu"
                aria-label="Открыть меню"
                aria-controls="btty-main-panel"
                aria-expanded={drawer === 'menu'}
                onClick={() => setDrawer('menu')}
              >
                <BttyIcon name="menu" />
              </button>
            )}
            <b>бэтти</b>
            <button
              type="button"
              className="b-a-button b-mobile-projects"
              aria-label="Открыть проекты"
              aria-controls="btty-project-panel"
              aria-expanded={drawer === 'projects'}
              onClick={() => setDrawer('projects')}
            >
              {orgs.current ? initials(orgs.current.name) : 'Проекты'}{' '}
              <BttyIcon name="down" />
            </button>
          </div>
          {pathname === '/btty/cases' ? <div id="btty-feed-tools" /> :
            pathname !== '/btty' && <BttyBreadcrumbs pathname={pathname} />}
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
            {hasProject && user?.id && user.orgId && <PublicationNotifications
              key={user.id+':'+user.orgId} userId={user.id} orgId={user.orgId}
              name={orgs.current?.name || 'Проект'}/>}
            {user?.name && <span className="b-notifications-user" title={user.name}>
              {initials([user.name,user.lastName].filter(Boolean).join(' '))}
            </span>}
          </div>
        </header>
        <main
          className={
            'b-shell-content' + (pathname === '/btty' ? ' b-home-content' : pathname === '/btty/cases' ? ' b-feed-content' : '')
          }
          id="btty-content"
        >
          {orgs.error && (
            <p className="b-alert" role="alert">
              {orgs.error}
            </p>
          )}
          {hasProject ? (
            children
          ) : (
            <section className="b-home-empty-card">
              <BttyIcon name="cases" />
              <h1>Создайте первый проект</h1>
              {canCreate ? (
                <button className="b-a-button primary" onClick={openCreate}>
                  Создать проект
                </button>
              ) : (
                <p>Доступные проекты появятся здесь после приглашения.</p>
              )}
            </section>
          )}
        </main>
      </div>
      {hasProject && (
        <div className="b-mobile-navigation" inert={!!drawer}>
          <BttyNavigation pathname={pathname} mobile />
        </div>
      )}
      {creating && (
        <WriteOnly>
          <ProjectForm
            close={() => setCreating(false)}
            created={async (project) => {
              setCreating(false);
              await orgs.mutate();
              await orgs.changeOrg(project, '/btty');
            }}
          />
        </WriteOnly>
      )}
    </div>
  );
}

function ProjectForm({
  close,
  created,
}: {
  close: () => void;
  created: (p: { id: string }) => Promise<void>;
}) {
  const { busy, request, run, error } = useBtty();
  const [name, setName] = useState('');
  const attempt = useRef<{ name: string; key: string } | null>(null);
  return (
    <Dialog title="Создать проект" close={close} busy={busy}>
      <form
        className="b-stack b-a-dialog-body"
        onSubmit={(event) => {
          event.preventDefault();
          const value = name.trim();
          if (!value) return;
          if (attempt.current?.name !== value)
            attempt.current = { name: value, key: crypto.randomUUID() };
          const key = attempt.current.key;
          void run(async () => {
            const project = await request(
              '/projects',
              'POST',
              { name: value },
              key
            );
            await created(project);
          }, 'Проект создан');
        }}
      >
        <Field label="Название проекта">
          <input
            value={name}
            onChange={(event) => setName(event.target.value)}
            required
            maxLength={72}
          />
        </Field>
        {error && <p role="alert">{error}</p>}
        <Action
          type="submit"
          className="primary"
          loading={busy}
          disabled={!name.trim()}
        >
          Создать проект
        </Action>
      </form>
    </Dialog>
  );
}
