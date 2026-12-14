# Текущее состояние Бэтти

14.12.2026. **Этап A принят владельцем. Этап B с Master Article подготовлен, но не завершён: повторная сборка ожидает ресурсного решения.** Ветка `btty/editorial-core`, база Postiz v2.26.4.

Владелец утвердил новую концепцию: одна каноническая статья объекта — Single Source of Truth, производные площадок актуализируются будущим Content Sync Agent. AGENTS/PRODUCT/ARCHITECTURE/ROADMAP/BACKLOG/DECISIONS/EDITORIAL_CORE_PLAN обновлены. Архитектурный коммит: cafac20.

Подготовлены четыре BTTY модели, история карточки и master, независимые версии, source pointers, session API, tenant/role/CSRF checks, optimistic locks/idempotency/restore. Миграция прошла на восстановленной копии и пустой БД, включая repeat deploy; 91 прежняя таблица не изменена. Свежий backup БД/медиа проверен восстановлением. Unit 15/15 проходят.

**Рабочая БД остаётся на схеме A, новая миграция ещё не применена.** Полная сборка текущего B, compiled integration, HTTP/регрессия и финальная приёмка не завершены. Локальный контур временно остановлен для сборки; volumes и прежние образы сохранены. Повторный запуск требует минимум 60 GiB из AGENTS, сейчас около 59,83 GiB. Порог не понижен, данные/кэши не удалялись. Запрошено разовое разрешение владельца на продолжение под прежним ресурсным контролем.

Серверный запрет A в коде не менялся. Реальные соцсети/публикации, Make/WordPress/DNS/production не затронуты. Сам Agent/OpenAI/расход токенов, UI и derivative CRUD не реализуются на B.

Промежуточный отчёт: [STAGE_B.md](docs/btty/STAGE_B.md). Принятый A: [STAGE_A.md](docs/btty/STAGE_A.md). Следующий шаг после решения ресурса: build → integration на копии → live migration → HTTP/regression/restart verification → окончательный отчёт и остановка до нового подтверждения. До production: clean dependency install после восстановления Docker Hub и off-Mac backup/restore. Merge в btty/main запрещён.
