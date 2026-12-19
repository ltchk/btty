# Согласованный backlog Бэтти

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
- [ ] J1.6: отдельно проверить холодную frontend сборку/Next/Sentry memory budget: Webpack OOM, штатный Turbopack с локальным maps-off флагом собран; не менять зависимости/6GiB VM автоматически.
- [ ] J1.6: отдельно разобрать недоступность upstream CopilotKit runtime info (504/network в browser J1.2), не подключая ИИ автоматически.
- [ ] После реализации: целевая проверка доступности, touch44, zoom200%, mobile keyboard, rich roundtrip и безопасности затронутых путей.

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
