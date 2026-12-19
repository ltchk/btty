'use client';
import React from 'react';
import Link from 'next/link';
import ModeComponent from '@gitroom/frontend/components/layout/mode.component';
import { Panel } from './ui';
export function EditorialSettings() {
  return (
    <div className="b-stack">
      <div>
        <h1>Настройки</h1>
        <p className="b-muted">
          Оформление и действующие настройки рабочего пространства.
        </p>
      </div>
      <Panel title="Оформление">
        <div className="b-row">
          <p>Светлая или тёмная тема</p>
          <ModeComponent />
        </div>
      </Panel>
      <Panel title="Профиль и рабочее пространство">
        <p>
          Профиль, часовой пояс и остальные штатные настройки сохранены в
          Postiz.
        </p>
        <Link className="b-a-textlink" href="/settings">
          Открыть настройки Postiz ↗
        </Link>
      </Panel>
      <Panel title="Редакционный процесс">
        <p>
          Одобрение относится к конкретной редакции. Отправка требует отдельного
          распоряжения.
        </p>
        <p className="b-muted">
          Реальная отправка заблокирована. Интеллектуальная синхронизация пока
          недоступна.
        </p>
        <Link className="b-a-textlink" href="/btty/review">
          Перейти к согласованию →
        </Link>
      </Panel>
    </div>
  );
}
