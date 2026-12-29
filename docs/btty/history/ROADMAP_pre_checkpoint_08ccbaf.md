# Архив перед контрольной фиксацией SOCIAL Beta

Историческая редакция при HEAD `08ccbaf`. Ссылки и указания относятся к исходному расположению файла и прежнему этапу. Действующие правила находятся в [AGENTS.md](../../../AGENTS.md).

# Дорожная карта

## Текущая точка — этап6

Этапы1–5.1 приняты; этап6 реализован и развёрнут локально14007, ждёт итоговой приёмки. Новых UI-разделов, ИИ, реальных коннекторов и внешнего размещения нет. Дальнейшие работы/merge не начинать автоматически. [Отчёт](STAGE_UNIVERSAL_6.md).

## История до рабочего внедрения этапа6

Этап3 принят, этап4 общих review/schedule/fake delivery завершён на копии — [STAGE_UNIVERSAL_4.md](STAGE_UNIVERSAL_4.md). Остановка до приёмки. Этап5 — Postiz composer/preview/media/calendar adapters, оба сценария в принятом UI; этап6 — отдельно разрешённое локальное внедрение. Рабочие DB/UI/runtime и real publishing bar не меняются автоматически. Следующие записи исторические.

Текущая точка: этапы1–2 приняты; единые draft API этапа3 завершены и проверены только на копии — [STAGE_UNIVERSAL_3.md](STAGE_UNIVERSAL_3.md). Остановка до приёмки. Этап4 review/fake delivery, этап5 Postiz/UI и этап6 рабочее внедрение требуют отдельных решений. Рабочие DB/UI/editorial-home-1 неизменны; реальные отправки заблокированы. Последующие записи — история.

Актуально: этап1 принят, этап2 ownership/snapshot/migration rehearsal выполнен на копии — [STAGE_UNIVERSAL_2.md](STAGE_UNIVERSAL_2.md). После отчёта остановка. Этап3 (общие drafts/capabilities/authz/idempotency/CAS), дальнейший review/fake, адаптер Postiz и working migration требуют следующих решений владельца.

Текущий приоритет от20.12.2026 — [универсальный автопостинг](UNIVERSAL_PUBLISHING_AUDIT.md), направление согласовано. Этап1 контрактов и отдельного макета завершён — [STAGE_UNIVERSAL_1.md](STAGE_UNIVERSAL_1.md). Прежняя главная зафиксирована отдельно. Следующие этапы — миграция на восстановленной копии → единые drafts → review/fake delivery → адаптер Postiz и UI → локальная приёмка. Каждый начинается после решения владельца. Реальный транспорт согласуется отдельно. Следующие записи описывают предыдущие этапы.

Выбор после J0: **A основной + C дополнительный режим статьи**. J1.1–J1.5 приняты владельцем. J1.6 локально проверен с ограничениями: [STAGE_J1_6.md](STAGE_J1_6.md). Fresh backup/restore, demo editor/conflict/history/freshness/review/fake delivery и16 responsive сочетаний выполнены, прежние build/tests переиспользованы без новых сборок. Ручная upload/zoom/mobile-keyboard/cross-browser приёмка и решение по touch44 остаются явно открыты. После отчёта остановка до решения владельца; F/G/интеграции не начинаются автоматически.

**Новый порядок после визуальной приёмки E: J0 (исследование/проектирование) → выбор владельца → отдельно разрешённая реализация выбранного интерфейса → F/G/внешние интеграции.** E функционально предварительно принят, дизайн отклонён. J0 не изменяет рабочее приложение; артефакты — [design/j0](../../design/j0/README.md). Историческое описание этапов ниже сохранено; прежнее ожидание приёмки E не определяет актуальный приоритет.

14.12.2026. A–D приняты владельцем. E разрешён: E1–E4 реализованы и проверены, E5 проверен после полной сборки, backup/restore и полного перезапуска; ожидается приёмка владельцем. Факты и границы — [STAGE_E.md](STAGE_E.md). F не начат и требует отдельного подтверждения. Текущий статус — [PROJECT_STATUS.md](../../PROJECT_STATUS.md).

A: backup/restore, Prisma baseline/versioned migrations, unconditional server/worker/provider deny-all. B: case/history/master/history/source pointers/session API. C: независимые rich derivatives и immutable media, происхождение/restore, безопасные import/sync contracts, CAS/dedup/no-change/incoming защита, Postiz draft reference. Одна Master Article остаётся SSOT.

D: review/approval точной revision/content/media/platform/recipient/settings, индивидуальный/массовый exact-view confirm, отзыв/доработка; отдельные per-publication dispatch commands с UTC/IANA расписанием/отменой/CAS, final gate/attempt journal/UNKNOWN; исключительно fake/manual. Real publishing полностью закрыт A. Нет AI/OpenAI/внешних connectors или Temporal workflow изменений.

E: минимальный master-centric UI, Save and Sync в рамках реально доступных возможностей, freshness/diff/history/review, понятные команды и результат отмены/UNKNOWN; максимально использовать компоненты Postiz. Агент не должен изображаться работающим, пока не реализован. E реализован в согласованной ветке, локальные проверки описаны в STAGE_E_RESULT.md. «Сохранить и синхронизировать» явно недоступно до агента.

F: полный редакционный цикл, UI/load/resource/restore и окончательная локальная приёмка. Реальный Content Sync Agent, semantic merge/prompt evaluation/outbox/autoSync и real delivery transport — отдельные согласованные работы, не подразумеваются fake результатами D.

Действующие ресурсы40/25/60 GiB с оценкой пика, Docker4 CPU/6 GiB. До production: off-Mac encrypted backup/restore, clean dependency install после доступности Docker Hub, актуальный security/dependency audit и план Temporal state transfer. Реальные интеграции, Make/WordPress/DNS/production — отдельные разрешения. После отчёта E остановка, merge в btty/main запрещён.
