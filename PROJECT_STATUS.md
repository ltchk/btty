# Текущее состояние Бэтти

Обновлено: **14.12.2026**. **Этап A редакционного ядра завершён** в ветке `btty/editorial-core`. Приложение доступно на **http://127.0.0.1:14007**; образ `btty/postiz-local:editorial-a`, база Postiz v2.26.4.

Сделаны приватные backup БД приложения/медиа и проверка восстановления: 91 таблица, один файл, все отпечатки/checksum совпали. Ключи отдельно. Baseline проверен на пустой/восстановленной БД, принят рабочей БД без изменения прежних данных. Startup использует версионированные миграции, проверяет checksum истории и drift, блокирует worker при ошибке. Db push/reset через package scripts запрещены.

Сервер запрещает внешние публикации во всех организациях: HTTP/API, сервисы/очередь, activities, автоматизация, plugs и экземпляры провайдеров. Утверждённой отправки пока нет. Временно закрыты и remote provider helpers до read-only allowlist. Черновики, редактор, локальные медиа и календарь сохранены. Реальных аккаунтов/публикаций нет; internal-сеть сохранена.

Проверки: unit 11/11; compiled 15/15 (35 провайдеров/235 методов); HTTP 12/12; regression smoke 11/11; полная сборка успешна; семь сервисов healthy. Протоколы — .local/reports/stage-a. Данные/секреты/backup не входят в Git/образ. Temporal workflow и schema.prisma не изменены. Визуальный UI новых изменений не проверялся, нагрузочная/production приёмка не заявляется.

Известные ограничения и исправленные проблемы (SQL stdout truncation, первый Jest exit137, Docker Hub timeout и локальный build workaround) — [STAGE_A.md](docs/btty/STAGE_A.md). Это локальный backup на том же Mac; off-host backup и полный Temporal restore не выполнены. Чистая установка зависимостей заново не проверялась: используется прежний verified image с полной пересборкой исходников.

Подробный отчёт: [STAGE_A.md](docs/btty/STAGE_A.md). Изменения Postiz: [UPSTREAM_TOUCHPOINTS.md](docs/btty/UPSTREAM_TOUCHPOINTS.md). Следующие этапы: [BACKLOG.md](BACKLOG.md). **Остановиться и ждать подтверждения этапа B.** Merge в btty/main, реальные каналы, Make/WordPress/DNS/production не разрешены.

Финальный restart app/gateway проверен повторными 11 smoke tests; новый synthetic draft сохранён. Ресурсы: около 60.77 GiB свободно, 2.11 GiB контейнерной RAM, pressure normal; VM 4 CPU/6 GiB.

## Актуальное разрешение — B / Master Article

A принят владельцем. B разрешён после пересмотра архитектуры, сейчас в работе: cases/master/history/source pointers/API. После B остановка. Прежний запрет перехода к B выше заменён прямым разрешением владельца. Agent/OpenAI/реальные сети/Make/WordPress/production не входят.
