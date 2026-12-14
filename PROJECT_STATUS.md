# Текущее состояние Бэтти

14.12.2026. **A/B приняты владельцем. C реализован, собран и проверен локально; ожидает приёмки. D не начат.** Ветка `btty/editorial-core`, Postiz v2.26.4.

Приложение работает на **http://127.0.0.1:14007**, все семь сервисов healthy, image `editorial-c`. Одна каноническая статья остаётся SSOT. Добавлены независимые rich DERIVED drafts, история/provenance/restore, immutable common media, безопасные sync/import contracts с CAS/dedup/no-change/incoming защитой ручных изменений и explicit native DRAFT links. Реального ИИ/автозапуска/нового UI нет.

Полная сборка frontend/backend/orchestrator exit0. Unit27/27; compiled PostgreSQL B+C26/26; HTTP B+C97/97; compiled safety15/15 (35 providers/235 methods); HTTP safety12/12; startup gate3/3; Postiz regression11/11 до и11/11 после restart; publishing canaries2/2. Проверено совпадение43 production-source/workflow/migration/lockfile hashes работающего образа с checkout, исключение private paths и отсутствие OpenAI key.

Свежая pre-live копия95 таблиц/медиа восстановлена. Additive migration C применена, все прежние значения95 таблиц сохранены, live drift=0. Post-test restore:101 таблица/3 uploads/2 private files/10 защитных triggers. После полного stop/up сохранены принятые B card/master, C working head6/hash,6 редакций/3 sync audits и private bytes; actual authenticated GET/download прошли. Источники и native original draft/media не потеряны.

Постоянный minimum60 GiB/Default emergency25 и Docker4 CPU/6 GiB сохранены. После build старт был заблокирован при59,87 GiB; владелец отдельно разрешил завершение C с floor55. Минимальный C sample59,51, final free≈60,24 GiB, container RAM≈1,90 GiB, pressure normal, все OOMKilled=false/RestartCount=0. Никакой очистки images/cache/volumes/backups/пользовательских файлов не выполнялось.

Отчёт: [STAGE_C.md](docs/btty/STAGE_C.md). Диск и рекомендации40/25: [DISK_USAGE.md](docs/btty/DISK_USAGE.md). Код ядра `524f500`, operator/persistence/audit `aed88dd`; исходники сохраняются в собственный origin после secret scan без force/merge. Текущие handoff-коммиты — Git history ветки.

A deny-all, Temporal workflows и lockfile сохранены. Реальные соцсети/ИИ/OpenAI/Make/Drive/WordPress/DNS/production не подключались. До production — off-Mac backup/restore и clean dependency install после нормальной доступности Docker Hub. **Остановиться до подтверждения владельца. D/UI не начинать, merge в btty/main запрещён.**
