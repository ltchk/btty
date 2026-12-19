# Дорожная карта

Выбор после J0: **A основной + C дополнительный режим статьи**. План утверждён; J1.1 принят владельцем — [STAGE_J1_1.md](STAGE_J1_1.md). J1.2 (обзор/каталог/карточка A) реализован, отчёт — [STAGE_J1_2.md](STAGE_J1_2.md). J1.2 принят; J1.3 (статья A/C) реализован и локально проверен, результаты — [STAGE_J1_3.md](STAGE_J1_3.md). Визуальные уточнения приняты, J1.4 завершён локально:39 tests/frontend build,18 API +2 canaries, runtime/data/media сверка и7 healthy — [STAGE_J1_4.md](STAGE_J1_4.md). J1.4 принят, J1.5 завершён локально:34 tests/одна сборка,27 API +2 canaries,94 runtime hashes/data/media сверка и7 healthy — [STAGE_J1_5.md](STAGE_J1_5.md). После завершения остановка до подтверждения J1.6; F/G/интеграции не начинаются автоматически.

**Новый порядок после визуальной приёмки E: J0 (исследование/проектирование) → выбор владельца → отдельно разрешённая реализация выбранного интерфейса → F/G/внешние интеграции.** E функционально предварительно принят, дизайн отклонён. J0 не изменяет рабочее приложение; артефакты — [design/j0](../../design/j0/README.md). Историческое описание этапов ниже сохранено; прежнее ожидание приёмки E не определяет актуальный приоритет.

14.12.2026. A–D приняты владельцем. E разрешён: E1–E4 реализованы и проверены, E5 проверен после полной сборки, backup/restore и полного перезапуска; ожидается приёмка владельцем. Факты и границы — [STAGE_E.md](STAGE_E.md). F не начат и требует отдельного подтверждения. Текущий статус — [PROJECT_STATUS.md](../../PROJECT_STATUS.md).

A: backup/restore, Prisma baseline/versioned migrations, unconditional server/worker/provider deny-all. B: case/history/master/history/source pointers/session API. C: независимые rich derivatives и immutable media, происхождение/restore, безопасные import/sync contracts, CAS/dedup/no-change/incoming защита, Postiz draft reference. Одна Master Article остаётся SSOT.

D: review/approval точной revision/content/media/platform/recipient/settings, индивидуальный/массовый exact-view confirm, отзыв/доработка; отдельные per-publication dispatch commands с UTC/IANA расписанием/отменой/CAS, final gate/attempt journal/UNKNOWN; исключительно fake/manual. Real publishing полностью закрыт A. Нет AI/OpenAI/внешних connectors или Temporal workflow изменений.

E: минимальный master-centric UI, Save and Sync в рамках реально доступных возможностей, freshness/diff/history/review, понятные команды и результат отмены/UNKNOWN; максимально использовать компоненты Postiz. Агент не должен изображаться работающим, пока не реализован. E реализован в согласованной ветке, локальные проверки описаны в STAGE_E_RESULT.md. «Сохранить и синхронизировать» явно недоступно до агента.

F: полный редакционный цикл, UI/load/resource/restore и окончательная локальная приёмка. Реальный Content Sync Agent, semantic merge/prompt evaluation/outbox/autoSync и real delivery transport — отдельные согласованные работы, не подразумеваются fake результатами D.

Действующие ресурсы40/25/60 GiB с оценкой пика, Docker4 CPU/6 GiB. До production: off-Mac encrypted backup/restore, clean dependency install после доступности Docker Hub, актуальный security/dependency audit и план Temporal state transfer. Реальные интеграции, Make/WordPress/DNS/production — отдельные разрешения. После отчёта E остановка, merge в btty/main запрещён.
