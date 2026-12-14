# Дорожная карта

14.12.2026. Этап A принят. Этап B локально завершён с Master Article как Single Source of Truth; отчёт STAGE_B.md. B принят владельцем, C реализован и проверен локально (STAGE_C.md). D не начат. Предыдущий исследовательский порядок заменяется текущими A–F из [BACKLOG.md](../../BACKLOG.md).

B: сначала пересмотр архитектуры, затем четыре модели, additive migrations, карточки/master/history/source pointers и session-only API; изоляция, CSRF, optimistic locks, dedup/restore и регрессия A. Никаких ИИ-вызовов или новых UI на этом этапе.

C: derivatives и происхождение от master revision, отличать initial/current/incoming/approved/published, media, отдельный Postiz adapter, совместимость Make payload.

C также включает sync API с target/base revisions, rules snapshots, stale-result CAS и dedup jobs без ИИ. D: approvals и dispatch; реальный Content Sync Agent требует последующей реализации. No-change result фиксирует актуальность без переписывания текста; manual conflict не теряет правки. Отдельные approve и dispatch/freshness checks. Fake provider для всех положительных тестов.

E: редактор одной master статьи, Save and Sync, freshness/diff/ручная корректировка/история/review, переиспользование компонентов Postiz.

F: полный цикл и сохранность, безопасность, UI/ресурсы, обновление документации. Промышленная эксплуатация блокируется до off-Mac backup/restore и clean-install recheck после доступности Docker Hub. Все реальные подключения/Make modifications/production — отдельные разрешения. После C ждать подтверждения D.
