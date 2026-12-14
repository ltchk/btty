# Текущее состояние Бэтти

14.12.2026. **B принят владельцем; C реализован в коде и собран, runtime-приёмка временно остановлена ресурсным порогом.** Ветка `btty/editorial-core`, Postiz v2.26.4.

Полная сборка frontend/backend/orchestrator завершена успешно, image editorial-c. Unit27/27, prebuild real-PostgreSQL/filesystem B+C26/26. SQL C проверен на восстановленной и пустой базе; повторный deploy прошёл, прежние значения95 таблиц сохранены. Backup рабочей БД/медиа проверен восстановлением. Рабочая БД **ещё не мигрирована**, полный контур остановлен на сборку.

Следующий preflight показал59,87 GiB при постоянном минимуме60 GiB. Запуск PostgreSQL блокирован до отдельного разрешения на исключение либо освобождения места владельцем. Исключение B на C не переносилось, постоянные AGENTS/Docker4 CPU/6 GiB не менялись. Код/data/volumes/чужие образы не удалялись.

Осталось: final-image integration/safety/gate, working migration/start, actual API/native regression, private-media backup/restore, restart/persistence, итоговые docs/commits/scan/push. Не считать C принятым или завершённым до этих проверок. Результаты и ограничения — [STAGE_C.md](docs/btty/STAGE_C.md), прошлый принятый этап — [STAGE_B.md](docs/btty/STAGE_B.md).

A deny-all, Temporal workflows и lockfile сохранены. Реальные соцсети/ИИ/OpenAI/Make/Drive/WordPress/DNS/production не подключались. D/UI не начаты, merge в btty/main запрещён. До production — off-Mac backup/restore и clean dependency install после доступности Docker Hub.
