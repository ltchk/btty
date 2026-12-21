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

## Добавления D

| Путь | Причина | Проверка |
| --- | --- | --- |
| schema.prisma +20261214150000_btty_approval_dispatch | Четыре BTTY delivery/review модели, tenant FK/immutable snapshots/command transitions/dedup; прежние native поля не меняются | restored/empty/repeat SQL, original-data projection, live drift, PG conflicts/immutability |
| apps/backend/src/api/api.module.ts | Authenticated BttyDeliveryController и независимый fake worker/services | Full build, session API/role/CSRF/tenant, fake automatic dispatch |

Собственные BTTY Case/Editorial writers используют общий execution guard; master stale marking перенесён из CasesService updateMany в SQL trigger для единой защиты writers. MASTER media переиспользуют Revision.content/RevisionAsset. Новые delivery файлы изолированы в libraries/btty/src/delivery и backend/btty. Нет новых dependencies/lockfile, UI/native editor/calendar не меняются. MediaRepository guard C сохранён. Все frozen Temporal workflows, activities и policy/provider wrappers A не менялись относительно принятого C. Global blanket deny остаётся unconditional, fake path не открывает native allow-ветку.

Upstream merge должен сохранить registration, tenant compound keys и все custom SQL checks/indexes/triggers (Prisma schema не описывает их полностью), повторить миграционный checksum/drift gate, audit новых native mutations и test matrix A–D. Автоматический db push/reset запрещён. Отсутствие Git conflicts не доказывает безопасность. Infrastructure/resource policy40/25/60 — собственные operator files, historical exceptions B/C больше не используются.

## Добавления E

| Путь | Причина | Проверка |
| --- | --- | --- |
| apps/frontend/src/proxy.ts | Авторизованный вход ведёт в обзор Бэтти; исходные пути Postiz сохранены | build/browser/native regression |
| frontend/components/layout/top.menu.tsx, title.tsx | Дополнительные пункты Бэтти, корректный заголовок вложенных маршрутов | responsive/browser |
| frontend/components/layout/mode.component.tsx | Доступное имя и крупная кнопка смены существующей темы | light/dark browser |
| apps/backend/src/api/api.module.ts | Authenticated WorkspaceController и read-only projections | session/tenant/strict query HTTP |

Новые маршруты `/btty` и компоненты изолированы в frontend app/components/btty. Tiptap использует уже установленные зависимости; schema.prisma, migrations, package/lockfile и frozen Temporal workflow на E не меняются. Родной редактор/календарь/медиатека/каналы доступны; календарь Postiz переиспользован отдельной вкладкой, команды Бэтти читаются отдельно без подставных Posts/Integration. Глобальные CSS и дизайн-система не заменяются; собственные CSS ограничены `.btty`.

Собственные BTTY изменения: canonical HTML sanitizer отдельно от upstream social sanitizer, frozen inline-image refs с actual-byte gate, дополнительные immutable read DTO/номера редакций, expectedMasterRevisionId в startSync. Эти изменения не открывают native publishing path: A unconditional deny сохранён. Основные точки upstream merge — menu/proxy/module registration, установленная версия Next/Tiptap и безопасные media/read contracts. После обновления повторять rich-content roundtrip, unknown-markup source fallback, tenant/CAS/review/fake/security и native regression. Отдельный E миграционный шаг отсутствует.


## J0 — после визуальной приёмки E

J0: изменений оригинальных компонентов Postiz нет. design/j0 — автономные static assets вне apps/libraries и сборки. Изменены только документация/порядок этапов; все A–E upstream touchpoints выше сохраняются.


## J1.1 — оболочка A

- `apps/frontend/src/components/new-layout/layout.component.tsx`: только route-scoped presentation branch; общие providers, overlays, billing/impersonation/timezone сохранены. При upstream merge проверить обе оболочки и точность префикса.
- `apps/frontend/src/components/layout/organization.selector.tsx`: optional btty select, disabled/beforeChange/beforeReload; native default view сохранён. Используется прежний /user/change-org с последующей серверной проверкой членства.
- Собственные shell/navigation/icons, scoped tokens и unsaved registry находятся в components/btty. Backend/Prisma/Temporal/policy/API и зависимости не меняются.
- Локальный image pipeline `Dockerfile.frontend-incremental` повторно использует E runtime и dependencies, компилирует только frontend без сети; конфигурация production не затрагивается.
- Проверки common providers/payment boundary, native route branch, роли/menu, dirty workspace cancellation/denial и runtime/browser — STAGE_J1_1.md. Исторические A–E proofs не заменяются демонстрацией оболочки.


## J1.2 — обзор, каталог и карточка A

Изменений оригинальных компонентов Postiz нет. Перекомпоновка ограничена собственными `components/btty/catalog.tsx`, `workbench.tsx`, `icons.tsx` и новыми `case-details.tsx`, `case-overview.tsx`, `case-pages.css`. CaseDetails/CaseHistory извлечены из workbench без дублирующих компонентов. Существующие MasterPane/Publications/ReviewQueue/CaseMedia и защищённый API переиспользуются; backend/schema/Temporal/dependencies неизменны. При upstream merge сохранить tenant/session контексты J1.1 и rich editor, не применять page typography к содержимому статьи. Локальный incremental image использует принятый J1.1 runtime вместо E, компилирует только frontend без install/сети. Production-конфигурация не меняется.


## J1.3 — статья A и режим C

Оригинальные компоненты Postiz не меняются. Собственные master/article-editor/workbench/icons и новые editor-layout/focus-mode/editor-layout.css: одно дерево Tiptap/state, scoped shell class с cleanup, existing history/preview/media/API. ArticleEditor studio presentation включается только для Master; производные сохраняют прежний toolbar. Extensions, sanitizer/visualSafe, frozen image refs и server authority не меняются. Локальная сборка основана на принятом J1.2 без install/сети/пересборки backend/orchestrator. При обновлении Next/React/Tiptap проверить A↔C identity/undo/selection, latest callbacks,409/restore, source fallback и чтение protected media; layout не должен re-key/remount editor.


## Визуальная корректировка PostMyPost после J1.3

Оригинальные компоненты Postiz не меняются. Добавлены scoped postmypost.css/reference-icons.ts; собственные shell/dialog/ui и CTA используют выбранные glyphs и точные параметры источника. Theme/notification handlers, счётчик уведомлений, role/session/billing и dirty guards не переписываются; SVG decoration сохраняет исходные компоненты внутри оболочки. Rich content и данные не преобразуются ради темы. При upstream merge проверить cascade scoped CSS, checkbox/disabled/focus, popup layering, реальные темы и источник статических SVG. Native routes сохраняют самостоятельную штатную оболочку Postiz; текущая корректировка не переносит туда BTTY chrome. Backend/Prisma/Temporal/lockfile неизменны. Источник и доказательства — POSTMYPOST_VISUAL_MATCH.md.


Уточнение полосы/плотности и названий: собственные scoped CSS/navigation/catalog/breadcrumbs/route metadata, без правок оригинальных компонентов Postiz или серверных путей. Полоса65,75px/SVG21px, UI14/19,6; image editorial-pmp-2 использует принятый pmp-1 backend/orchestrator. Подробности и проверки в POSTMYPOST_VISUAL_MATCH.md.

## J1.4 — производные и медиатека объектов

Изменены только собственные publications/media/workbench/navigation и добавлены media-library/media-viewer/publication-media.css, /btty/media и целевые tests. Оригинальные UI-компоненты и backend/schema/Temporal/dependencies не меняются. В next.config.js добавлен opt-in build-only BTTY_LOCAL_BUILD_NO_SOURCEMAPS=1 для локального VM budget: productionBrowserSourceMaps/devtool/Sentry sourcemaps отключаются только при явном флаге; обычные upstream defaults сохранены. При merge сохранить условие и проверить актуальный Next/Sentry контракт. Native /media и upload-simple переиспользуются, source editor/Tiptap сохраняются. При upstream merge проверить media response shape, protected source downloads, session/org key, CAS payload и новое поле projection deliveryStatus: editorial detail не является delivery projection. Локальный incremental Dockerfile использует принятые зависимости и штатный Turbopack с локальным build-only режимом без source maps после неудачного Webpack эксперимента; обычный production pipeline сохраняется. Контракты и ограничения — STAGE_J1_4.md.

## J1.5 — согласование, расписание и журнал

Изменены только собственные review/delivery/calendar/navigation, добавлены receipt-action/settings/review-delivery.css и route /btty/settings. Оригинальные UI-компоненты/API/backend/schema/Temporal/dependencies не меняются. Переиспользуются native theme control, calendar и ссылки /launches, /settings. При upstream merge проверить read DTO revision.number/publication.version, signed preview/receipt/CAS контракты, result codes, native dynamic calendar/theme context и scoped CSS. Dockerfile переиспользует принятую базу J1.4/уже установленные зависимости; локальный maps-off build режим не расширяется на production defaults.


## J1.6 — итоговый приёмочный цикл

Изменений оригинальных компонентов Postiz или собственного кода приложения нет; обновлена только документация. editorial-j1-5/94 runtime hashes совпадают с исходниками. Native calendar/editor/media/settings прочитаны в браузере без изменения прежних данных. Известная upstream CopilotKit info504 воспроизведена, provider не удалён: installed native hooks зависят от контекста, supported disable не найден; cloud/OpenAI fallback запрещён. При будущей отдельной правке проверить этот контракт, не маскировать ошибку. Принятый compact PostMyPost CSS36/36,75px не выполняет touch44; native fallback select для других браузеров требует отдельной приёмки. Полный результат/ограничения — STAGE_J1_6.md.

## Перенос утверждённой главной

- `organization.selector.tsx` разделяет выбор рабочего пространства и его представление. Панель проектов Бэтти использует штатные `/user/organizations` и `/user/change-org`, проверку несохранённых изменений и загрузку заново после смены проекта. При обновлении Postiz сверять этот контракт, фильтрацию приглашённых участников и активную организацию.
- `launches/menu/menu.tsx` принимает переход из Бэтти к меню конкретного канала. Список каналов Postiz определяет доступный канал и его действия. Операции остаются в штатных обработчиках Postiz.
- Оболочка использует прежние компоненты темы и уведомлений. Проекция главной и создание организации проходят через существующий `BttySessionGuard`. Схема БД, проверки внешней публикации и Temporal сохраняются. Визуальные параметры зафиксированы в [DESIGN_SYSTEM.md](../../DESIGN_SYSTEM.md).

## Универсальные публикации — этап1

`libraries/btty/src/content/contracts.ts` переиспользует собственные `articleSchema`/`contentSchema`, не меняя оригинальный Postiz composer/providers/native writers. Runtime imports отсутствуют. Отдельный статический макет не входит в frontend build. Следующие этапы должны подключить существующие composer/media/preview/calendar/duplicate через единые защищённые API; native редактор нельзя включать как временный обход согласований. Детали — UNIVERSAL_CONTENT_CONTRACT.md.

## Универсальные публикации — этап2

В Prisma добавлены ContentItem/ContentRuntime, COMMON/STANDALONE и owner relations, с сохранением legacy case keys/FK. Две additive migrations включают ручные constraints/triggers, которые Prisma schema не выражает. Оригинальные providers/composer/Temporal/startup verifier не менялись. Собственные snapshots/assets/write-lock используют нового владельца; endpoints/UI остаются прежними. При обновлении Postiz проверять оба поколения schema/client, scoped owner FKs, unchanged v1 snapshots, общий lock и все прежние deny-all paths. Отчёт — STAGE_UNIVERSAL_2.md.


## Универсальные публикации — этап3

| Путь | Причина | Проверка |
| --- | --- | --- |
| `schema.prisma`, новая migration `20261220220000_btty_content_drafts` | Account FK/backrelation Integration, overrides/archive и aggregate version; provider/approval guards сохраняют прежние API/ID | Isolated deploy, old columns107/107, drift0, restore/startup gate |
| `apps/backend/src/api/api.module.ts` | ContentController в authenticatedController; native IntegrationManager передаёт узкую metadata-функцию в BTTY capabilities | Реальные Nest session/role/CSRF/tenant HTTP, targeted types; AuthMiddleware не менялся |
| `libraries/btty/src/cases`, `editorial`, `delivery/snapshots.service.ts` | Cases transaction adapter, общий revision writer/owner lock, content media API, account binding в v2 | Legacy ARTICLE/DERIVED create/edit/duplicate, CAS, media/restore, snapshot tests |

В native providers/DTO/composer/Temporal/deny-all paths/lockfile изменений нет. Capability registry сознательно ограничен просмотренными локальными adapters; после upstream update сверять реальные provider identifiers, scopes, account-type/media ограничения и повышать providerVersion. UNKNOWN/unverified нельзя повышать до поддерживаемого формата по одному наличию UI. Перед будущим composer adapter проверить все native write paths, не давать ему обходить BTTY immutable review/final gate. Этап3 source-only, в working runtime не развёрнут.


## Универсальные публикации — этап4

| Путь | Причина | Проверка |
| --- | --- | --- |
| `apps/backend/src/api/api.module.ts` | Eligibility service и metadata factory с offline native validator adapter; существующий authenticated DeliveryController сохраняется | Source Nest HTTP + targeted types; полный production bootstrap не выполнялся |
| `apps/backend/src/btty/delivery.controller.ts` | Content target/history routes, прежние case/review/dispatch routes сохранены | ARTICLE/SOCIAL/tenant/member/role/CSRF/replay tests |
| `libraries/btty/src/delivery`, `content/content.service.ts` | Общий owner/review/command gate, normalized schedules, live CAS read, history и DB conflict responses | Exact batch, concurrency, revocation, immutable bytes, partial/UNKNOWN/recovery |
| `content/native-validation.ts`, `content/capabilities.service.ts` | Узкий port переиспользует DTO/checkValidity/maxLength native providers; private facade заменяет dimensions только bound local reads | Реальные provider metadata/DTO в fake API, отдельные offline validator unit tests |

В provider исходниках, Prisma schema/migrations, Postiz posts writer, publishing policy, Temporal workflows, dependencies/lockfile и frontend изменений нет. После upstream update заново просматривать checkValidity/DTO: новая функция с сетевым действием не должна попасть в offline validation без отдельного адаптера. Не передавать native writer полномочия по успешному fake approval. Instagram account_type/live capabilities и реальный payload/media encoder остаются отдельной приёмкой.
