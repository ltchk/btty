> Итоговая сводка и точные границы: [STAGE_E_RESULT.md](STAGE_E_RESULT.md). Ниже — журнал выполнения.

# Этап E — пользовательский интерфейс

D принят владельцем, E1–E5 разрешены. F не начат. Ветка btty/editorial-core. Документ ведётся по ходу реализации; завершение не заявляется до итоговой приёмки.

## Основа и порядок

Существующий Postiz shell/theme/buttons и Tiptap используются повторно. Новые русские экраны изолированы в components/btty и route group /btty, стили scoped .btty. Корень после авторизации ведёт в обзор объектов; native editor/calendar/media/settings и остальные разделы сохраняются. Новых dependencies/DB schema не требуется. Дополнительные session-only read projections нужны для настоящих счётчиков, server-side поиска/фильтров/пагинации, workbench и media usage; write остаётся B–D API.

E1: навигация, обзор, каталог/создание, защищённые read projections. E2: карточка/источники/master rich editor/history/diff/restore/конфликты. E3: derivatives/media/provenance. E4: exact preview/approval, schedules/cancel/manual/journal и календарный контекст. E5: responsive390/768/1024/1440, light/dark, actual browser и screenshots, full build/regressions/backup/restore/persistence/scan/push. После каждого подэтапа — проверки и отдельный коммит.

Save and Sync явно недоступно без агента. Реальные провайдеры закрыты unconditional guard A; положительная отправка — только fake с явной маркировкой, manual — слова пользователя. Никаких AI/OpenAI/Make/Drive/WordPress/DNS/production изменений. Temporal workflows не меняются.

Ресурсы40/25/60 GiB, VM4 CPU/6 GiB. Normal source checks оценены1 GiB, full warm build6 GiB. Source checker использует disposable container на существующей dependency base, без install/pull. При typechecking приложение временно остановлено, итоговый запуск обязателен. Первые DOM tests выявили optional native canvas и NODE_ENV=production базы: test-only DOM harness отключает неиспользуемый canvas, NODE_ENV=test; продуктовые зависимости не меняются. Первая полная tsc попытка с2560 MiB heap завершилась V8 OOM, повтор выполняется с3072 MiB/4 GiB test-container при остановленном app; VM лимиты неизменны. Все промежуточные ошибки и финальные результаты фиксируются отдельно в приватном .local/reports/stage-e.

## Текущее выполнение

E1 завершён: frontend3/3, unit30/30, full frontend tsc, backend compile и real-PG projection test1/1 прошли (e1-checked). Приложение D на время тяжёлой проверки остановлено. После итоговой сборки E оставить7 healthy на127.0.0.1:14007.


## E2 — проверен

Карточка/source pointers/card history/restore и master rich editor/history/diff/restore/unsaved/conflict сохранение реализованы. Master остаётся главным редактором, не все editors одновременно. HTML/text/Markdown не конвертируются молча, unsupported visual markup остаётся source. Tiptap использует существующие dependencies, schema поддерживает headings/lists/links/emphasis/images; preview не исполняет active HTML и не грузит external images. Собственный canonical sanitizer сохраняет ordered list start/headings/emphasis/table source, native sanitizer Postiz не меняется.

E2: frontend7/7, unit30/30, full frontend tsc/backend compile, compiled canonical2+PG workspace1=3/3 (e2-passed). Canonical DOM tests выполняются native Node compiled harness: Jest29 не понимает transitive ESM DOMPurify dependency; реальный sanitizer не mock. Тест выявил потерю start из-за URI allowlist, исправлена безопасная numeric/identifier attr политика. Own strict TS callback annotation исправлена. Сохраняются API stageA–D и схема без миграции. E3/4/5 ещё впереди.


## E3 — проверен

DERIVED по семи площадкам и нескольким formats, создание без канала, preview/manual edit/copy/history/provenance, manual freshness attestation, common media/Postiz upload/selection/version/order/cover/download/usage реализованы. Master tab остаётся главным, summary derivatives отображается ниже без множества editors. Массовая интеллектуальная синхронизация не имитируется.

Protected inline images используют стабильный https://btty-assets.invalid/UUID marker с совпадающим data attr и RevisionAsset ref; editor/preview отображают только authenticated local bytes. Review gate допускает только эти exact immutable refs и вновь проверяет actual SHA256. Unfrozen external/Markdown/video embeds остаются закрыты; native A guard не меняется. Canonical sanitizer сам удаляет data:/javascript: img, не полагаясь на import order upstream hook. Для ручной no-change проверки startSync принимает expectedMasterRevisionId и серверно отклоняет несовпадение до создания job. Approval не выдаётся этой проверкой.

E3: frontend9/9, unit30/30, full frontend tsc/backend compile, compiled B/C/D/workspace/canonical/safety65/65 (e3-final). Проверены реальные immutable inline-image approval/final fake call, media corruption block и expected-master mismatch без job. Test DB/media изолированы; новый source-check lock запрещает параллельные тяжёлые проверки. Одна из промежуточных проверок была остановлена вручную при перекрытии запусков, затем полный последовательный прогон прошёл; min disk/pressure не достигли аварийных порогов. E4/E5 впереди.


## E4 — проверен

Объектная и workspace review очередь используют D preview/confirm. Перед каждым confirm загружаются точные immutable revisions по ID из подписанного view; отображаются recipient/text/summary/hashtags/links/media/параметры, exclusion reasons и расписание. Bulk/all-current/индивидуальный review, return/revoke, отдельные test-now/schedule/per-platform times/manual confirmation реализованы. Retry после неоднозначного HTTP failure повторяет тот же token/key/payload, без новой команды по клиентской инициативе. Journal показывает попытки/ошибки/UNKNOWN/manual/test provenance, cancel до boundary, reschedule и явный safe retry. UNKNOWN retry не предлагается.

Календарь Бэтти — scoped read projection D commands с period/filter/pagination; native LaunchesComponent переиспользован отдельной вкладкой и исходный /launches сохранён. BTTY commands не материализуются как фиктивные native Posts/Integration. IANA conversion использует native user timezone default, explicit offset и reject nonexistent DST wall time. MASTER/DERIVED/current state независимы от review/delivery. Sources/write models не дублируются, SQL migration не требуется.

E4: frontend14/14, unit30/30, full frontend tsc/backend compile, compiled/safety65/65 (e4-checked). Два useRef initial values исправлены по TypeScript19 React declarations. Проверены exact token/case/revision UI, no dispatch from approval, stable key after failure, stale exclusion, UNKNOWN without retry, Moscow offset/DST gap и календарный scoped range validation. Реальный браузер/full build/API/runtime screenshots — E5, ещё не объявлены выполненными.

## E5 — финализация и фактическая приёмка (в работе)

Первый полный образ editorial-e собран: frontend production/TypeScript, backend и orchestrator PASS. Минимальный disk sample сборки около54 GiB; VM4/6, pressure1, emergency25 не достигнут. Перед запуском создана fresh working backup stage-e-before-live-20261214; восстановлены105 таблиц и public/private media, checksums/drift PASS. Schema/migrations E не меняет, применять новую SQL не требуется.

Подготовлены stage-e-http/demo/runtime-check/persistence операторы и UI_ACCEPTANCE.md. Fixtures — две детерминированные схемы и двухсекундный H.264/MP4 на системном AVFoundation, без нового инструмента/зависимости/сети. Браузер localhost доступен; результаты реальных визуальных действий и снимки будут зафиксированы ниже только после выполнения.

Повторный E5 source/type/backend/PG/security прогон после браузерных исправлений: frontend16/16, unit30/30, full frontend tsc/backend compile и compiled65/65 PASS (`e5-final-source`). Включены новые негативные проверки: переключение editable/source/load не создаёт правки; очередь обновляет worker, закрытые journal не загружаются заранее. Минимальный sample этой фазы53,12 GiB, pressure1, VM4/6.

На первом live E образе: HTTP216/216 B–E и native publishing negatives12/12 PASS. Через UI создана отдельная «Демо · Проверка интерфейса», сохранена длинная русская rich-статья; выявлен и исправлен ложный dirty Tiptap. Каталог проверен390/768/1024/1440 без горизонтального overflow, просмотрены обе темы и защищённые фото. Основное демо содержит master+7 derivatives и3 media. Через браузер показаны/прочитаны exact8 review snapshots, выполнено массовое одобрение без dispatch; затем отдельно выданы3 FAKE commands. Telegram journal подтвердил тестовый SENT без реального внешнего вызова. Выявлен и исправлен устаревавший read journal/queue. Две промежуточные JPEG сохранены; окончательные снимки/результаты будут получены на финальном образе, а не объявляются проверенными заранее.

Повторная полная сборка `final-build` выполняется на той же закреплённой dependency base, без install/pull. Тестовые fixture encoder и operator Python scripts проверены; macOS Objective-C encoder создаёт отсутствующие схемы и H.264/MP4, не перезаписывает существующие. Schema/SQL/dependencies/frozen workflows/A policy по diff к принятому D не изменены.
