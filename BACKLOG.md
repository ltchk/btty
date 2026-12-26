# Backlog Бэтти

## Текущая сессия передачи

- [x] Остановить сборку/эксперимент; оставить прежний интерфейс 14037 и рабочие 14007/БД без обновления.
- [x] Сохранить незавершённые source changes и фактические результаты; убрать из активных инструкций отменённое Fast Refresh.
- [x] Сократить AGENTS.md и актуализировать PROJECT_STATUS.md/эту очередь; сохранить исторические снимки.
Документальный коммит и создание нового локального чата выполняются в конце этой передачи. Финальный SHA/id сообщаются в стартовом сообщении нового чата и владельцу. Это не задача для повторного выполнения в новой сессии.

## Ближайшая незавершённая функция — только после нового поручения

- [ ] **Зависшие предупреждения длины в SOCIAL footer.** При 490 символах открытого VK остаются сообщения других длинных account versions. WIP готов в двух файлах, логические проверки пройдены, но выпуск/приёмка отменены. Не отмечать исправленным.
- [ ] Если разрешат продолжение: проверить diff готового WIP, уникальность ARIA IDs и current/actual semantics; применить только на 14037 без остановки рабочих сервисов. Затем узко проверить 490 → длинный текст → 490, переход к другой версии, обе темы и сохранность независимых тел. Не повторять все старые provider/API матрицы.
- [ ] Уточнить завершённость визуальной приёмки SOCIAL Beta у владельца. Перенос нового UI на 14007, рабочая миграция и merge требуют отдельного решения.

## Сделано, не реализовывать повторно

- [x] Универсальный ARTICLE/SOCIAL, stage1–6, normal-auth рабочий контур этапа6; точные границы — профильные STAGE_UNIVERSAL_*.md.
- [x] Самостоятельный SOCIAL workspace, независимые версии/получатели, union settings, media/paste/reorder/swipe/link control.
- [x] SOCIAL Editor.js через HTML adapter: placeholder/hover/gutter/selection toolbar, safe paste, lists/quote/spoiler/code, protected save/history.
- [x] Отдельные previews Telegram/MAX/VK/Instagram/Threads/YouTube/TikTok/OK и Story; device/theme состояния и площадочные настройки зафиксированы в *_PREVIEW.md.
- [x] Native text ceilings, preview excess, inline rail/tooltip/highlight, референсный warning summary/нейтральный counter, reflow markers после удаления блоков — до коммита 9895c59.

## Отложено или отменено

- **Fast Refresh/быстрое обновление отменено владельцем.** Не начинать как следующий пункт и не использовать экспериментальный контейнер как готовый runtime. История попытки — SESSION_HANDOFF.md; детали приватно в .local.
- Объединение аккаунтов одной сети в одну общую версию отменено; независимые версии — действующее решение.
- Отдельный конструктор Story не запрашивался; кнопку «Создать историю» не добавлять.
- Генерические сообщения «поддержка Story не подтверждена, отправка заблокирована» в composer отклонены; server guards сохраняются, UI показывает только согласованные сообщения.

## Дальнейшие задачи, не разрешения на выполнение

- [ ] Ручная приёмка обычного upload, zoom200%, iOS/Android keyboard/safe area, reduced motion, Safari/Firefox. Не включать разрешения расширения автоматически и не называть недоступный upload проверенным.
- [ ] Обсудить touch targets: принятые компактные контролы меньше44px; не менять дизайн самостоятельно.
- [ ] Автообновление delivery state после worker completion; сейчас достоверный результат в журнале/после обновления состояний. Это не dev Fast Refresh.
- [ ] Устранение upstream CopilotKit `/info`504 / Agent default not found, сохраняя native hooks; не подключать реальный ИИ или облачный fallback.
- [ ] Перед production: cold dependency/build/Next-Sentry memory проверка при отдельном ресурсе ≥60 GiB, независимые off-Mac encrypted backups/restore и план Temporal state transfer.
- [ ] Реальный semantic Sync Agent: source validation, точечные изменения/three-way merge, prompts/rules UI, outbox/claim/autoSync и явный retry — отдельный согласованный этап.
- [ ] Provider/account scopes и materialization/gate по exact native payload/asset bytes; реальные коннекторы и transport только после отдельной приёмки.
- [ ] Large-data pagination (текущий cap100), scoped import credentials/schema evolution, remote-storage adapters/SSRF, retention/orphan GC без потери истории и без автоматического удаления.
- [ ] UNKNOWN reconciliation без blind retry, расширенный экспорт пакета, дальнейший полный редакционный/нагрузочный цикл F/G.
- [ ] Ошибочный пустой volume `btty-dev_btty_assets` оставить до разрешения очистки; рабочий `btty-dev_btty-assets`, uploads/backups не трогать.

Полная прежняя очередь: [исторический снимок](docs/btty/history/BACKLOG_pre_handoff_9895c59.md). Текущий статус и запреты имеют приоритет над старыми stage permissions.
