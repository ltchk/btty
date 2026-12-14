# Этап B — Master Article: промежуточный статус

14.12.2026, btty/editorial-core. **Этап B не завершён: runtime-приёмка заблокирована ресурсным порогом.** A принят и его защита не ослаблялась.

Архитектура пересмотрена и закоммичена cafac20: одна MASTER BttyPublication и BttyRevision как SSOT; DERIVED с provenance/freshness, без дублирующих Article моделей. Обязательный будущий Content Sync Agent, ручные изменения/no-change/stale CAS/dedup/approval/published invariants описаны в ARCHITECTURE. Agent/OpenAI/токены не используются.

Подготовлены четыре модели, additive SQL с tenant FK и append-only history triggers. Свежий backup .local/backups/stage-b-20261214 проверен восстановлением: 91 прежняя таблица и один медиафайл совпали. Новая миграция прошла на восстановленной и пустой БД, включая повторный deploy; прежние таблицы не изменились. **К рабочей БД миграция B ещё не применена.**

Реализованы session-only API карточек/master/history/restore и strict DTO; CSRF+Origin, свежая membership/роль, org scope, version conflict, idempotent create, HTML sanitize/source link normalization. Истории карточки и статьи независимы, no-op не добавляет редакцию, restore добавляет. Master edit отмечает derivatives NEEDS_SYNC без перезаписи текста. UI/derivative CRUD/AI/approvals/dispatch на B не включаются.

Подготовлены PostgreSQL integration tests (конкуренция, duplicate requests, FK/tenant, immutable histories, source ownership, freshness и sanitizer) и HTTP session/CSRF/role/isolation tests. Их запуск требует нового собранного образа. Unit 15/15 проходят. Первый Jest import существующего DOM sanitizer оказался несовместим с ESM-зависимостью: чистые contracts отделены от sanitizer, сам sanitizer проверяется в подготовленном compiled integration test, без mocks.

Первая сборка начиналась при 60,71 GiB. После корректировки контракта round-trip sourceId она остановлена, чтобы текущий код и образ не расходились. Для повторного запуска доступно около 59,83 GiB; AGENTS.md требует минимум 60 GiB. Владелец получил запрос о разовом продолжении под прежним ресурсным контролем. Порог не снижен, данные/кэши не удалялись. Полная сборка текущего B, применение live migrations, compiled/HTTP/regression/persistence tests и окончательная приёмка пока не выполнены. Локальный контур остановлен на время сборки; volumes и прежние образы сохранены.

Перед production отдельно обязательны clean dependency install после восстановления Docker Hub и off-Mac backup/restore. Make/WordPress/DNS/production/реальные соцсети не менялись, Temporal workflows/guard A не изменялись.

Следующий шаг после решения ресурса: повтор build → compiled integration на копии → применение reviewed additive migration → HTTP+регрессия A+restart/backup verification → окончательный отчёт и остановка до подтверждения C.
