# Исторический снимок перед передачей сессии

Не действующие инструкции. Включает прежние разовые разрешения и незавершённые черновые записи. Актуальные требования находятся в корневых AGENTS.md, PROJECT_STATUS.md и BACKLOG.md. Разрешения из архива автоматически не возобновлять. Базовый коммит снимка: 9895c59.

# Backlog Бэтти

## Текущая точка — этап6

- [x] Этап5.1 принят владельцем.
- [x] Этап6: полная сборка, normal auth, fresh verified backup/restore, migration rehearsal/live migration и deployment14007.
- [x] Сохранность957 прежних строк/17 файлов, compatibility rollback без потери SOCIAL, обе темы/adaptive и fake acceptance; исправлен bounded read timeout с реальной8s регрессией.
- [ ] Итоговая визуальная приёмка владельца.
- [ ] Будущие ИИ/real transport/внешняя эксплуатация требуют отдельного плана, разрешения, off-Mac restore и cold recheck≥60GiB. Автоматически не начинать.

[Факт и ограничения](../STAGE_UNIVERSAL_6.md).

## История до рабочего внедрения этапа6

**5.1 реализован, ждёт визуальной приёмки:** единый контракт карточек без NULL platforms, браузерная SOCIAL-регрессия, компактный локализованный редактор, раздельные review/plan, календарь без штриховки/наложений с корректным command time. Проверки — STAGE_UNIVERSAL_5_1.md. Новый runtime только14037; этап6 не разрешён.

Универсальный автопостинг, этап5: реализованы защищённые адаптеры composer/provider forms/media/preview и Calendar Postiz, ARTICLE+SOCIAL на главной/в каталоге, scoped read models, серверный запрет native writers. Проверки:71 unit/9 suites и24 различные API-группы. Отчёт и визуальная приёмка — docs/btty/STAGE_UNIVERSAL_5.md. Рабочая БД и14007 не обновляются. Этап6/реальные отправки/merge требуют следующего согласования.

## Универсальный автопостинг — этап4

- [x] Этап3 принят владельцем; отдельное ресурсное исключение этапа4 получено.
- [x] Общие selected/all-in-content previews, submit/approve/return/revoke ARTICLE/SOCIAL через прежний механизм.
- [x] Exact account/revision/media/settings, COMMON/archive/unverified запреты, отзыв соответствующих approvals и READY.
- [x] Fake now/schedule, общий план и индивидуальные полные замены, UTC/IANA/DST, reschedule/cancel/CAS.
- [x] Независимые account commands, partial success, explicit FAILED_SAFE retry, UNKNOWN/lease recovery без blind retry.
- [x] Обобщённые owner locks, current role/account/final-byte checks, replay и параллельные операции.
- [x] Общий журнал approvals/commands/attempts/events и актуальные CAS/configuration в Content GET.
- [x] Pure Postiz validators переиспользованы без SDK/auth/HTTP; native deny-all сохраняется.
- [ ] Приёмка этапа4 владельцем.
- [ ] Отдельное разрешение этапа5: Postiz composer/preview/media/calendar adapters и интерфейс двух сценариев.
- [ ] Позже — отдельно согласованное рабочее backup/migration/build/start, реальные коннекторы не включаются автоматически.

[Отчёт](../STAGE_UNIVERSAL_4.md), [API](../CONTENT_DELIVERY_API.md). Все испытания — на копии, working DB/UI сохранены. Следующие записи исторические.

## Универсальный автопостинг — этап3

- [x] Этап2 принят, реализация и испытания только на изолированной восстановленной копии.
- [x] Единый session API ARTICLE/SOCIAL: пустой draft без каналов/case/MASTER, get/list/PATCH.
- [x] Несколько аккаунтов одной/разных сетей, common + индивидуальные overrides, immutable media/history/restore.
- [x] Duplicate без approval/dispatch/history источника; собственные media refs и перенос inline HTML; совместимость ARTICLE и прежних DERIVED API.
- [x] Server capabilities/native metadata/scopes/state, неподтверждённые account-specific форматы не объявляются доступными.
- [x] Tenant/member/role/CSRF/revocation/idempotency/CAS, конфликт двух окон, атомарные отказы.
- [x] 24 различные API-группы, targeted types, 59 различных unit tests; миграция/restore/startup gate на копии, working105/954/17 неизменны.
- [x] Приёмка этапа3 владельцем.
- [x] Отдельное разрешение этапа4: общий review/preview/fake delivery получено; UI-проекции каталога — этап5.
- [ ] Затем адаптеры Postiz composer/calendar и UI, отдельно согласованные рабочие migration/deployment.

[Отчёт](../STAGE_UNIVERSAL_3.md), [API](../CONTENT_API.md). Реальные отправки закрыты, UI не менялся. Следующие записи исторические.

## Универсальный автопостинг — этап2

- [x] Этап1 принят владельцем; прежняя главная сохранена отдельно.
- [x] BttyContentItem ARTICLE/SOCIAL, COMMON/STANDALONE и additive contentItem ownership реализованы в schema/migrations.
- [x] Fresh backup/restore:105 таблиц,954 строки,17 файлов. Миграция только на отдельной восстановленной копии, старые поля сохранены, drift=0.
- [x] Составные FK, owner locks, immutable identity/history, EXECUTING и UNKNOWN проверены на копии;33 DB/concurrency/rollback checks пройдены.
- [x] Старый snapshot v1 сохраняется, явный v2 для SOCIAL реализован; targeted typecheck и57 contract tests пройдены.
- [x] Откат с сохранённой расширенной схемой и fence SOCIAL: старый startup gate не обходится, прежний клиент создаёт/читает/редактирует ARTICLE; forward backup/restore сохраняет все таблицы.
- [x] Приёмка этапа2 и отдельное разрешение этапа3 получены.
- [x] Этап3: единые draft APIs, серверные member/role/tenant/idempotency/CAS, common/overrides/media и account capabilities; working DB по-прежнему не мигрировать автоматически.

Отчёт/ограничения — [STAGE_UNIVERSAL_2.md](../STAGE_UNIVERSAL_2.md). Новых UI и внешних отправок нет; этап3 не начинать до подтверждения. Нижеследующие приоритеты — история предыдущего решения.

## Текущий приоритет — универсальный автопостинг

20.12.2026. Владелец потребовал два равноценных сценария. Предыдущие пункты о преимущественной работе только с Master Article остаются историей реализации первого сценария. Архитектурное направление согласовано, реализован только первый этап; последующие изменения требуют отдельного решения. План — [UNIVERSAL_PUBLISHING_AUDIT.md](../UNIVERSAL_PUBLISHING_AUDIT.md).

- [x] Зафиксировать требование самостоятельных публикаций без WordPress, MASTER и объекта работ, с общим и индивидуальным контентом, медиа, preview, согласованием, NOW/SCHEDULE, индивидуальным временем, календарём и duplicate.
- [x] Провести аудит Postiz composer/calendar/providers и обязательных case/master связей, SQL triggers и серверных gate. Результат является анализом исходников, не приёмкой реализации.
- [x] Согласовать направление ContentItem ARTICLE/SOCIAL, общее содержание/overrides и сохранение прежних snapshots/approval hashes.
- [x] Этап1: отдельно зафиксировать главную `d075ebb`, реализовать независимые контракты, capability protocol и отдельный макет создания без MASTER/case. 46 tests и targeted TypeScript — STAGE_UNIVERSAL_1.md. Это не внедрение standalone в рабочее приложение.
- [ ] Утвердить отдельный интерактивный макет меню создания, главной, общего каталога и календаря для обоих сценариев.
- [ ] Реализовать provider/account capability resolver на проверенных адаптерах/DTO; исключить единый выдуманный набор форматов.
- [ ] После согласования проверить additive ownership migration на восстановленной копии; сохранить IDs, историю, bytes, approvals, команды и UNKNOWN.
- [ ] Обобщить существующие revisions/media/review/dispatch/worker без второго publisher и фиктивных объектов; CASE API оставить совместимым.
- [ ] Подключить native composer, preview, индивидуальные часы, media и duplicate к общим draft/approval APIs; закрыть обходы через native updates/settings/attachments/date/status, public API/MCP/plugs/repeats/autopost/worker.
- [ ] Проверить оба сценария, tenant/role/CAS/idempotency, частичные ошибки и UNKNOWN на fake, общий календарь без дублей, темы и четыре ширины.
- [ ] Отдельно согласовать внедрение и миграцию рабочей БД с verified backup/restore. Реальные отправки, каналы, транспорт и production требуют отдельного разрешения.

Этап1 завершён, ожидается приёмка. Следующий возможный этап2 — ownership migration только на восстановленной копии, после резервного копирования и проверки восстановления; рабочую БД не менять. Прежняя главная сохранена отдельно. Левая часть «Создать» остаётся WordPress, меню — Пост/История/Reels / Shorts / Clips. Подробности — [STAGE_UNIVERSAL_1.md](../STAGE_UNIVERSAL_1.md).

## Предыдущие этапы

- [x] Уточнение по календарю PostMyPost в Chrome: полоса65,75px,14/19,6px400, dark#D1D6DC, icons21px; «Обзор»→«Главная», «Объекты»→«Посты» в навигации/каталоге/breadcrumbs. Проверено на editorial-pmp-2.


**Приоритет владельца после E: J0 → выбор дизайна → отдельно разрешённая реализация нового UI → F/G.** Функциональность E предварительно принята; актуальный визуал PostMyPost принят владельцем. J0 предоставляет исследование/аудит/tokens и отдельные прототипы `design/j0`, рабочий frontend не меняется.

- [x] После J1.3: прямое указание владельца перенести реальные визуальные параметры и UI SVG PostMyPost; отчёт POSTMYPOST_VISUAL_MATCH.md. Функциональный J1.4 не начинается автоматически.

- [x] J0: изучить авторизованный PostMyPost и официальную справку; разделить факты и ограничения.
- [x] J0: три компоновки карточки/статьи, основные разделы, demo-состояния, desktop/mobile/light/dark.
- [x] Выбор владельца: A — основной интерфейс, C — дополнительный режим статьи. B исключён.
- [x] Конкретный план J1.1–J1.6: docs/btty/UI_IMPLEMENTATION_PLAN.md.
- [x] План утверждён; J1.1 разрешён и выполнен: оболочка A/tokens/nav/theme, targeted tests и runtime/browser проверка — STAGE_J1_1.md.
- [x] J1.1 принят; J1.2 разрешён отдельно: обзор/каталог/карточка A реализованы; результаты — STAGE_J1_2.md.
- [x] J1.2 принят; J1.3 разрешён: одна статья/редактор A + CSS режим C, результаты — STAGE_J1_3.md.
- [x] Визуал принят, разрешено продолжить функционал J1.4.
- [x] J1.4: производные/медиа завершены локально;39 frontend tests, build/TypeScript,18 API +2 public canaries,90 runtime hashes,750 строк/17 файлов сохранены,7 healthy. STAGE_J1_4.md; после отчёта остановка до приёмки.
- [x] J1.5: завершён локально;34 frontend tests/одна сборка,27 API +2 public canaries,94 runtime hashes,750 строк/17 файлов сохранены,7 healthy. STAGE_J1_5.md; после отчёта остановка до подтверждения J1.6.
- [ ] До production, отдельная ресурсная фаза: чистый dependency install/cold build и Next/Sentry memory budget (≥60GiB + peak preflight). J1.6 по прямому разрешению выполнен без новых сборок; принятый Turbopack/maps-off build J1.5 переиспользован. VM6GiB/зависимости автоматически не менять.
- [x] J1.6: исследовать CopilotKit info504 без подключения ИИ: воспроизведено; supported disable flag не найден, native hooks зависят от provider.
- [ ] Отдельно решить upstream CopilotKit504/Agent default not found, сохранив native hooks и запрет облачного fallback/OpenAI без разрешения.
- [x] J1.6: свежий backup/restore, отдельный demo UI/editor/conflict/restore/freshness/review/fake delivery/manual;16 A/C/theme/width комбинаций, API/security/data/media/runtime proofs. STAGE_J1_6.md; ожидается решение владельца.
- [ ] Ручная приёмка: обычный file upload, фактический zoom200%, iOS/Android keyboard/safe area, reduced motion и Safari/Firefox. Browser upload automation требует отдельного решения по разрешению расширения.
- [ ] Доступность: принятые компактные36/36,75px controls ниже touch44; согласовать увеличенные targets/режим, не менять дизайн автоматически.
- [ ] UX: автообновление сводного delivery state после worker completion; сейчас достоверный итог доступен в журнале и после «Обновить состояния».
- [ ] Пустой вспомогательный volume btty-dev_btty_assets, созданный ошибкой имени в приёмочном inventory: оставить до отдельного согласования очистки. Рабочий btty-dev_btty-assets и backups не трогать.

14.12.2026. Главный сценарий — редактирование одной Master Article. Content Sync Agent — фундаментальная будущая часть ядра, его реальная реализация не подменяется контрактом C.

| Этап | Статус | Результат |
| --- | --- | --- |
| A | Принят владельцем | Backup/restore, versioned migrations, server/worker/provider deny-all |
| B | Принят владельцем | Case/history/master/history/source pointers/session API |
| C | Принят владельцем | Rich derivatives/immutable revisions/media; sync API/CAS/dedup/no-change/manual conflicts; synthetic import; explicit Postiz draft reference; STAGE_C.md |
| D | Принят владельцем | Approval конкретной revision/hash, отзыв/доработка, отдельный dispatch command, cancel/claim/final freshness checks, audit/errors/unknown outcome, fake provider |
| E | Реализован и локально проверен; ожидает приёмки владельцем | Master-centric UI, Save and Sync, diff/freshness/history/review; компоненты Postiz |
| F | Не начат | Полный редакционный цикл, UI/load/resource/restore приёмка |

Реальный Sync Agent: source validation, прежний стиль/точечные semantic changes и three-way merge; индивидуальные prompt/rules UI и проверенные platform format limits; outbox/claim/autoSync и явный retry terminal job. Всё требует следующего согласованного объёма; OpenAI и расход токенов на C запрещены и не выполнялись.

Postiz: versioned materialization/rebinding native editor с историей. C PostLink divergence означает изменение относительно сохранённого binding snapshot, не равенство BTTY/native текста. D dispatch обязан проверять точный native payload/asset bytes и одобренную revision/hash; существующая link не разрешает отправку.

Media/import: large-data pagination списков publications/assets (текущий cap100); scoped import credentials/schema evolution без перезаписи card/source pointers; remote-storage adapters/SSRF policy; orphan GC/retention без потери истории и без автоматического удаления snapshots.

До промышленной эксплуатации: независимые off-Mac encrypted backups + restore; повтор clean dependency install после нормальной доступности Docker Hub; план Temporal state transfer. Текущие копии локальны. Реальные каналы — отдельная приёмка, Make/WordPress/DNS/production не менять.

Ресурсы: владелец утвердил40 GiB normal /25 emergency /60 cold-large. Перед фазой оценивать peak и запас; Docker4 CPU/6 GiB. DISK_USAGE.md сохраняет исторический read-only C inventory; новая политика описана в LOCAL_DEVELOPMENT.md. Очистка не разрешена: не выполнять pruning/deletion/Docker.raw/GC. После E остановка до подтверждения F, merge запрещён.

D границы/follow-up: реальная provider materialization и gate по точному native payload требуют отдельной реализации/приёмки; A не ослабляется. UNKNOWN reconciliation workflow без blind retry, historical manual backfill вне current approved snapshot, UI копирования текста/скачивания медиа/точного preview реализован на E; расширенный экспорт пакета — дальнейшая задача. Повторная новая публикация после SENT требует явного отдельного variant, автоматическое update/delete не реализовано. Fake500ms worker не считается real network reliability design. Реальная semantic проверка no-change пока human/fake, не доказательство истинности генерации.
