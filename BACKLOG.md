# Согласованный backlog Бэтти

14.12.2026. Главный сценарий — редактирование одной Master Article. Content Sync Agent — фундаментальная будущая часть ядра, его реальная реализация не подменяется контрактом C.

| Этап | Статус | Результат |
| --- | --- | --- |
| A | Принят владельцем | Backup/restore, versioned migrations, server/worker/provider deny-all |
| B | Принят владельцем | Case/history/master/history/source pointers/session API |
| C | Реализован и проверен локально, ожидает приёмки | Rich derivatives/immutable revisions/media; sync API/CAS/dedup/no-change/manual conflicts; synthetic import; explicit Postiz draft reference; STAGE_C.md |
| D | Не начат, нужно подтверждение | Approval конкретной revision/hash, отзыв/доработка, отдельный dispatch command, cancel/claim/final freshness checks, audit/errors/unknown outcome, fake provider |
| E | Не начат | Master-centric UI, Save and Sync, diff/freshness/history/review; компоненты Postiz |
| F | Не начат | Полный редакционный цикл, UI/load/resource/restore приёмка |

Реальный Sync Agent: source validation, прежний стиль/точечные semantic changes и three-way merge; индивидуальные prompt/rules UI и проверенные platform format limits; outbox/claim/autoSync и явный retry terminal job. Всё требует следующего согласованного объёма; OpenAI и расход токенов на C запрещены и не выполнялись.

Postiz: versioned materialization/rebinding native editor с историей. C PostLink divergence означает изменение относительно сохранённого binding snapshot, не равенство BTTY/native текста. D dispatch обязан проверять точный native payload/asset bytes и одобренную revision/hash; существующая link не разрешает отправку.

Media/import: large-data pagination списков publications/assets (текущий cap100); scoped import credentials/schema evolution без перезаписи card/source pointers; remote-storage adapters/SSRF policy; orphan GC/retention без потери истории и без автоматического удаления snapshots.

До промышленной эксплуатации: независимые off-Mac encrypted backups + restore; повтор clean dependency install после нормальной доступности Docker Hub; план Temporal state transfer. Текущие копии локальны. Реальные каналы — отдельная приёмка, Make/WordPress/DNS/production не менять.

Диск: DISK_USAGE.md содержит read-only inventory и рекомендации.40/25 можно рассмотреть для bounded warm runtime/build,60 оставить для cold/неизмеренных/больших операций. Постоянная политика пока60/default emergency25, только завершение C имело отдельное55/55. Решение владельца о новой политике/очистке ещё не принято. Не выполнять pruning/deletion/изменения Docker.raw/GC. После C остановка до подтверждения, merge запрещён.
