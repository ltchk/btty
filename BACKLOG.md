# Backlog Бэтти

## Только после нового поручения

- [ ] Уточнить завершённость визуальной приёмки SOCIAL Beta у владельца. Перенос нового UI на 14007, рабочая миграция и merge требуют отдельного решения.

## Сделано, не реализовывать повторно

- [x] Футер SOCIAL по открытому тексту и отдельные доступные описания ошибок аккаунтов (`d9502ef`). Проверены 490 → 7217 → 490, переключение версий, обе темы и сохранение независимых тел на 14037.
- [x] Положение курсора слева от «Напишите текст» после ⌘A и Delete (`72eac9e`). Проверены первая буква и Enter на 14037.
- [x] Вставка `article_html` на 14037 (`4b77f36`). Проверены 15 блоков, 3 ссылки, 2 пункта списка.
- [x] Настройки блока SOCIAL на 14037 одним списком (`29d0b81`). Проверены форматы, перемещение и удаление, обе темы и клавиатура.
- [x] Маркер Instagram после списка с отступами на 14037 (`c0711fc`). Проверены 2789 → 2200 → 2789 и обе темы.
- [x] Форматирование блоков SOCIAL на 14037 (`56f1e46`). Проверены отступы, списки и маркер Instagram в предпросмотре. Подготовка отправки проверена в отдельном процессе. [Проверки](docs/btty/EDITORJS_SOCIAL.md#форматирование-публикации).
- [x] «Версия поста» и общий вертикальный предпросмотр на 14037 (`8bf43f3`). Проверены два редактора, семь каналов, сохранение и повторное открытие.
- [x] Исправлена ошибка 500 при чтении черновика на 14037 (`7bf8166`). Проверены повторное открытие, медленный запрос и права доступа.
- [x] Убраны зазоры между предпросмотрами и под шапкой, добавлены «Все» и подсказки с именами аккаунтов на 14037 (`7616fef`).
- [x] Зафиксированы [способ применения и переход на следующую сборку 14037](docs/btty/SESSION_HANDOFF.md). При следующей разрешённой сборке проверять все восемь изменений интерфейса из исходников без временного JS и старых стилей.

- [x] Универсальный ARTICLE/SOCIAL, stage1–6, normal-auth рабочий контур этапа6; точные границы — профильные STAGE_UNIVERSAL_*.md.
- [x] Самостоятельный SOCIAL workspace, независимые версии/получатели, union settings, media/paste/reorder/swipe/link control.
- [x] SOCIAL Editor.js через HTML adapter: placeholder/hover/gutter/selection toolbar, safe paste, lists/quote/spoiler/code, protected save/history.
- [x] Отдельные previews Telegram/MAX/VK/Instagram/Threads/YouTube/TikTok/OK и Story; device/theme состояния и площадочные настройки зафиксированы в *_PREVIEW.md.
- [x] Native text ceilings, preview excess, inline rail/tooltip/highlight, референсный warning summary/нейтральный counter, reflow markers после удаления блоков — до коммита 9895c59.

## Отложено или отменено

- **Fast Refresh/быстрое обновление отменено владельцем.** Не начинать как следующий пункт и не использовать экспериментальный контейнер как готовый runtime. История попытки — [SESSION_HANDOFF.md](docs/btty/SESSION_HANDOFF.md); детали приватно в .local.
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
