# Текущее состояние Бэтти

14.12.2026. **Этап B — Master Article реализован и проверен локально. Этап C не начат.** Ветка `btty/editorial-core`, база Postiz v2.26.4. Приложение оставлено на **http://127.0.0.1:14007**, образ `editorial-b`, семь сервисов healthy.

Одна каноническая статья на объект без подключения WordPress; отдельные истории карточки/статьи, append-only restore, source pointers, session API, tenant/role/CSRF checks, optimistic version conflict и idempotent create. Master edit отмечает DERIVED как NEEDS_SYNC без перезаписи их текста; Agent/OpenAI не реализованы и токены не расходуются.

Добавочная миграция B применена к рабочей БД: все 91 прежние табличные отпечатки совпали. Свежий pre-migration backup восстановлен. Post-test backup восстановлен с 95 таблицами/медиа и четырьмя custom triggers. После restart точные версии/хеши/истории Case/Master сохранены, исходный Postiz DRAFT/медиа также сохранены.

Проверки: unit 16/16; compiled PostgreSQL 8/8; B HTTP 35/35; compiled safety 15/15 (35 провайдеров/235 методов); HTTP safety 12/12; regression 11/11 и повтор после restart 11/11. Полная сборка frontend/backend/orchestrator exit 0. Publishing canary после restart — 403. Runtime source hashes API/domain/schema/policy совпали с checkout.

A deny-all, Temporal workflows и lockfile не менялись. Реальные соцсети/Make/WordPress/DNS/production не затронуты. Новые экраны относятся к E; B — модель и API. Полная визуальная/mobile/load/real-provider приёмка не заявляется.

Разовое разрешение ресурса исполнено с аварийным floor 40 GiB; постоянные 60 GiB в AGENTS не изменены. Docker 4 CPU/6 GiB. Финальный замер 61.01 GiB свободно и 2.06 GiB контейнерной RAM, pressure normal. Образы/данные/volumes других проектов и пользовательские файлы не удалялись.

Отчёт: [STAGE_B.md](docs/btty/STAGE_B.md). Дальнейшие задачи: [BACKLOG.md](BACKLOG.md). До production — clean install после восстановления Docker Hub и off-Mac backup/restore. **Остановиться и ждать подтверждения C. Merge в btty/main запрещён.**
