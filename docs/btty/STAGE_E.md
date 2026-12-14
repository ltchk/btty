# Этап E — пользовательский интерфейс

D принят владельцем, E1–E5 разрешены. F не начат. Ветка btty/editorial-core. Документ ведётся по ходу реализации; завершение не заявляется до итоговой приёмки.

## Основа и порядок

Существующий Postiz shell/theme/buttons и Tiptap используются повторно. Новые русские экраны изолированы в components/btty и route group /btty, стили scoped .btty. Корень после авторизации ведёт в обзор объектов; native editor/calendar/media/settings и остальные разделы сохраняются. Новых dependencies/DB schema не требуется. Дополнительные session-only read projections нужны для настоящих счётчиков, server-side поиска/фильтров/пагинации, workbench и media usage; write остаётся B–D API.

E1: навигация, обзор, каталог/создание, защищённые read projections. E2: карточка/источники/master rich editor/history/diff/restore/конфликты. E3: derivatives/media/provenance. E4: exact preview/approval, schedules/cancel/manual/journal и календарный контекст. E5: responsive390/768/1024/1440, light/dark, actual browser и screenshots, full build/regressions/backup/restore/persistence/scan/push. После каждого подэтапа — проверки и отдельный коммит.

Save and Sync явно недоступно без агента. Реальные провайдеры закрыты unconditional guard A; положительная отправка — только fake с явной маркировкой, manual — слова пользователя. Никаких AI/OpenAI/Make/Drive/WordPress/DNS/production изменений. Temporal workflows не меняются.

Ресурсы40/25/60 GiB, VM4 CPU/6 GiB. Normal source checks оценены1 GiB, full warm build6 GiB. Source checker использует disposable container на существующей dependency base, без install/pull. При typechecking приложение временно остановлено, итоговый запуск обязателен. Первые DOM tests выявили optional native canvas и NODE_ENV=production базы: test-only DOM harness отключает неиспользуемый canvas, NODE_ENV=test; продуктовые зависимости не меняются. Первая полная tsc попытка с2560 MiB heap завершилась V8 OOM, повтор выполняется с3072 MiB/4 GiB test-container при остановленном app; VM лимиты неизменны. Все промежуточные ошибки и финальные результаты фиксируются отдельно в приватном .local/reports/stage-e.

## Текущее выполнение

E1 завершён: frontend3/3, unit30/30, full frontend tsc, backend compile и real-PG projection test1/1 прошли (e1-checked). Приложение D на время тяжёлой проверки остановлено. После итоговой сборки E оставить7 healthy на127.0.0.1:14007.
