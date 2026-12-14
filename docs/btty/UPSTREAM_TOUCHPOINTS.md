# Изменения компонентов Postiz: этап A

База v2.26.4 / 2174aebd2a17663f7617c6e84d481e81a67130d0.

| Путь | Причина | Проверка |
| --- | --- | --- |
| apps/backend/src/api/routes/posts.controller.ts; public-api/routes/v1/public.integrations.controller.ts | Отказ now/schedule до подготовки содержимого | stage-a-http.py |
| libraries/nestjs-libraries/src/database/prisma/posts/posts.service.ts | Запрет schedule/status/date/repeat/automation/workflow | compiled-safety.test.cjs + HTTP |
| тот же каталог, posts.repository.ts | Защита прямой записи QUEUE; новый update создаёт DRAFT | compiled-safety.test.cjs |
| libraries/nestjs-libraries/src/integrations/integration.manager.ts | Защитить сами экспортируемые экземпляры, включая MCP | Матрица всех provider methods |
| libraries/nestjs-libraries/src/database/prisma/integrations/integration.service.ts | Запрет direct plugs | compiled-safety.test.cjs |
| .../automations/automation.service.ts; .../autopost/autopost.service.ts | Запрет обходов через автоматизацию | compiled-safety.test.cjs |
| apps/orchestrator/src/activities/post.activity.ts | Терминальный запрет post/comment/pending/finalize/plugs; missing sweep не запускает очередь | compiled-safety.test.cjs |
| activities/automation.activity.ts; autopost.activity.ts | Non-retryable отказ до сервиса | compiled-safety.test.cjs |
| package.json | Миграционный запуск; блокировка push/reset; отдельные тесты | startup gate + build |
| tsconfig.base.json | Alias @btty/* | Полная сборка |

Существующий schema.prisma, State enum и все frozen Temporal workflow не изменены. Добавлена SQL baseline migration. Изолированные новые policy/test файлы — libraries/btty. Прочие изменения infra/local и compose.local принадлежат локальной инфраструктуре Бэтти. После каждого upstream merge проверять новые provider mutation methods, динамические tools и write paths; отсутствие текстовых конфликтов не доказывает безопасность.

## Добавления B

| Путь | Причина | Проверка |
| --- | --- | --- |
| libraries/nestjs-libraries/src/database/prisma/schema.prisma | Четыре BTTY модели и enums, reverse relation Organization; оригинальные поля/State не меняются | validate/full build, rehearsal/restore/live drift |
| apps/backend/src/api/api.module.ts | Регистрация BttyCasesController в authenticatedController и BTTY service/session guard | HTTP35 |
| apps/backend/src/main.ts | Разрешённые CSRF/idempotency headers и JSON body limit для /btty | HTTP CSRF/Origin/strict DTO |

Новые BTTY файлы изолированы в libraries/btty/src/cases и apps/backend/src/btty. Исходные Temporal workflows, provider guards A, существующий редактор/календарь/медиатека и lockfile на B не менялись. infra/local содержит операторские backup/migration/tests/resource wrappers; default minimum60 сохранён, stage flag40 используется только по разовому разрешению.

## Добавления C

| Путь | Причина | Проверка |
| --- | --- | --- |
| schema.prisma | Расширения Publication/Revision, шесть BTTY таблиц, tenant compound keys и reverse relations Media/Post | SQL rehearsal restored/empty/live diff, FK/immutability tests |
| media/media.repository.ts | Нельзя удалять Postiz Media, использованный immutable BTTY snapshot; 409 + DB race guard | Real repository + direct DB soft/hard deletion negatives |
| apps/backend/src/api/api.module.ts | Authenticated BttyEditorialController, Editorial/Assets services | Actual session HTTP/CSRF/tenant tests |

Остальные C файлы находятся в libraries/btty/src/editorial, apps/backend/src/btty и infra/local. Temporal workflow/activity/policy/provider wrappers A, Postiz State, frontend/editor/calendar и lockfile на C не меняются. Media/Post compound keys не изменяют прежние PK. Source-level integration ограничена registration/media deletion/schema; upstream merge обязан повторить provider mutation audit, native drafts/media regression и миграционный drift. BTTY sync jobs не используют/не модифицируют Temporal history. Локальный compose добавляет явный private-media volume, backup/restore умеет оба volumes.

C финальная проверка: unit27, PG26, HTTP97, safety matrix15/HTTP12/gate3, native regression11+11, restart/persistence/restore.43 production sources/workflows/migrations/lockfile совпали с image. Host-only operator changes: scripts/btty-local up и database.thaw используют --pull never для имеющихся pinned images (явный pull остаётся отдельно); run-monitored имеет explicit one-time C55 flag, defaults60/25 не изменены. Disk audit только читает и сохраняет private reports. Business runtime исходники после full build не менялись. Итог и ограничения — STAGE_C.md/DISK_USAGE.md.
