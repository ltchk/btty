# Текущее состояние Бэтти

## Точка передачи

- Репозиторий: `/Users/pavelletucka/Projects/btty`; ветка `btty/editorial-core`.
- Функциональный HEAD до документальной передачи: **`9895c59a0f5e00333cc18c6f7a65a5399f560ad2`** (`fix(social): retain current text limit markers after edits`). Документальный коммит после него не означает нового deployment; точный финальный SHA передаётся в стартовом сообщении нового чата и проверяется `git log -1`.
- **Последнее поручение: только документация и создание нового чата в существующем проекте Codex.** Исправление предупреждений и его сборка остановлены по прямой команде. Ничего не применять/возобновлять без следующего задания.
- [Подробная передача и точка продолжения](docs/btty/SESSION_HANDOFF.md). [Действующие ограничения](AGENTS.md). [Незавершённые задачи](BACKLOG.md).

## Что реально работает

| Контур | Состояние |
| --- | --- |
| `http://127.0.0.1:14007/btty` | Рабочий этап6, штатная авторизация; семь сервисов healthy. В этой сессии image/БД/сервисы не обновлялись и не перезапускались. |
| `http://localhost:14037/preview` | Изолированный приёмочный SOCIAL UI на сохранённой production-сборке; BUILD_ID **`MHvofu__iAW6vkIzOj6RA`**. Переключения на новый frontend не было. |
| Fast Refresh/dev | **Не настроен и отменён.** Экспериментальный контейнер остановлен, исходники эксперимента убраны из активного Git diff. Не запускать заново. |
| Попытка отдельной сборки фикса | **Прервана** до выпуска; конфигурация/лимиты 14037 и его исходники возвращены к предыдущему runtime. Частичный `.next-warning-fix` не является готовой сборкой. |

## Принятые результаты

- ARTICLE/Master Article и самостоятельный SOCIAL — равноправные сценарии; защищённые draft/review/approval/fake now/schedule/calendar/history реализованы. Рабочий этап6 описан в [STAGE_UNIVERSAL_6.md](docs/btty/STAGE_UNIVERSAL_6.md); цифры его проверок — исторические результаты, не свежий аудит БД.
- Дальнейший SOCIAL UI, Editor.js, media/link preview и адаптеры площадок развивались **только на 14037**, не на рабочем 14007.
- Независимость account versions сохраняется, даже для двух аккаунтов одной сети. COMMON технический, вкладки не меняют получателей; settings объединяются по совместимым выбранным аккаунтам.
- Основной дизайн/логотипы/шрифт утверждены; Editor.js заменяет только SOCIAL text slot, сохраняет canonical HTML и прежние protected APIs. Реальные transport/ИИ/Make не включены.
- Принятые preview и их проверки: [Telegram](docs/btty/TELEGRAM_PREVIEW.md), [MAX](docs/btty/MAX_PREVIEW.md), [VK](docs/btty/VK_PREVIEW.md), [Instagram](docs/btty/INSTAGRAM_PREVIEW.md), [Story](docs/btty/STORY_PREVIEW.md), [Threads](docs/btty/THREADS_PREVIEW.md), [YouTube](docs/btty/YOUTUBE_PREVIEW.md), [TikTok](docs/btty/TIKTOK_PREVIEW.md), [OK](docs/btty/ODNOKLASSNIKI_PREVIEW.md).
- [Editor.js и лимиты](docs/btty/EDITORJS_SOCIAL.md): текущая выпущенная точка исправляет исчезновение inline markers после сокращения текста, triangle 8px и пересчёт открытого текста. Это **не** исправляет зависший footer.

## Незавершённый код

Два сохранённых, **не закоммиченных и не применённых** файла:

- `apps/frontend/src/components/btty/content-editor.tsx`: footer по открытому тексту; actual ошибки других версий — в отдельных доступных descriptions аккаунтов.
- `apps/frontend/src/components/btty/social-workspace.spec.tsx`: регрессия 5000 → 490, переключение независимых версий, recipients/ARIA.

19 уникальных целевых тестов прошли при подготовке WIP; после переноса descriptions повторён один из них. Это не live-приёмка. В текущем runtime баг воспроизведён: VK 490, markers исчезли, шесть старых footer messages остаются. Собственный тестовый материал сохранён; остальные семь версий и COMMON не изменились, approvals/commands = 0. Пользовательские drafts не reload/save.

Проверка отмены: прежние девять контейнеров сохранили ID/image/mounts/StartedAt; семь рабочих healthy, dev остановлен, BUILD_ID прежний. Приватный proof: `.local/reports/warnings-only/cancelled-proof.json`.

## Следующее действие

Новая сессия читает передачу и подтверждает готовность, **не начинает BACKLOG автоматически**. Если владелец отдельно вернётся к предупреждениям — использовать готовый WIP, не исследовать заново и не возобновлять Fast Refresh. Визуальная приёмка/перенос UI на 14007/real transport остаются отдельными решениями.

Предыдущий длинный статус сохранён в [историческом снимке](docs/btty/history/PROJECT_STATUS_pre_handoff_9895c59.md); противоречивые старые «следующий этап не разрешён» не являются текущей инструкцией.
