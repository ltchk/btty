# Согласованный backlog Бэтти

14.12.2026. Основной сценарий — одна Master Article и производные, Content Sync Agent является обязательным ядром продукта.

| Этап | Статус | Результат |
| --- | --- | --- |
| A | Принят владельцем | Backup/restore, migrations, полный серверный запрет отправки |
| B | Завершён; отчёт STAGE_B.md | Cases/history/master/history/source pointers/API/tenant isolation |
| C | Не начат | Derivatives/версии/provenance/manual changes/Postiz links/media/import compatibility |
| D | Не начат | Content Sync Agent, prompts/rules, CAS/dedup/freshness, approvals/dispatch/fake tests |
| E | Не начат | Master-centric UI, Save and Sync, diff, review, история |
| F | Не начат | Полная локальная приёмка, backup/ресурсы/UI/безопасность |

Перед промышленной эксплуатацией: независимые backup за пределами MacBook с проверкой restore; повторить clean dependency install после восстановления Docker Hub. До подключения площадок — отдельная приёмка. Make/WordPress/DNS/production не менять. После B остановка до нового подтверждения.

Допуск C: перед первым incoming import отделить выделение max revision number от working head под общей блокировкой; incoming не меняет publication.version. Это обязательная задача C, на B incoming writer отсутствует.
