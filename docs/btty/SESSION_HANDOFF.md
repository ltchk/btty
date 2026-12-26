# Передача проекта в новую сессию Codex

## Что делать при входе

Открыть **существующий локальный проект Codex `btty.ru` (Бэтти)**, projectId `c074c290-a911-4203-8adf-a8b889f9a70e`. В проекте уже доступны два root paths: `/Users/pavelletucka/Documents/ChatGPT/btty.ru` и **`/Users/pavelletucka/Projects/btty`**. Git-команды и работа с кодом — только во втором. Использовать тот же checkout, **`btty/editorial-core`**, без новой ветки/worktree/проекта.

Прочитать корневые AGENTS.md, PROJECT_STATUS.md и BACKLOG.md. Проверить `git status --short`, `git branch --show-current`, `git log -1`. **Затем подтвердить готовность и ждать задачи.** Текущее поручение — только передача; ни исправление, ни сборку, ни настройку автообновления самостоятельно не продолжать.

## Версия и незавершённые изменения

Функциональный HEAD перед коммитом этой документации: **`9895c59a0f5e00333cc18c6f7a65a5399f560ad2`**. Он уже содержит marker reflow fix; предыдущие `c676877` — summary/counter и `c4eef12` — inline markers. Новый документационный коммит не меняет работающие приложения. Его точный финальный SHA указан в стартовом сообщении нового чата; проверять локальный HEAD, а не предполагать другой branch.

WIP остаётся **не закоммиченным**:

| Файл | Содержимое | SHA256 рабочего файла на передаче |
| --- | --- | --- |
| `apps/frontend/src/components/btty/content-editor.tsx` | Current-text footer, separate actual account descriptions/IDs | `648e0411439707323213558b90b896839965912922605b4c08fa020846bf9cdc` |
| `apps/frontend/src/components/btty/social-workspace.spec.tsx` | 5000→490, independent versions/recipients/ARIA regression | `a3936e0a68cee5602c70225d33643b25f467c65e94fb172552adcddfd85916cd` |

Не сбрасывать эти файлы и не включать их в документационный коммит. Не считать WIP выпущенным. Остальные активные fast-mode конфигурационные изменения возвращены к HEAD; экспериментальные scripts сохранены приватно, а не добавлены в Git.

## Последние решения владельца

1. Независимые аккаунтные версии сохраняются, даже для одной сети. Ранний ответ о совместном тексте отменён последующим «не переделывай логику».
2. Current editor markers/preview excess считают открытый текст для всех выбранных площадок. Actual ошибки других версий остаются у их аккаунтов, source bodies не копируются друг в друга.
3. Наблюдаемый bug: после сокращения открытого текста до490 footer всё ещё показывает actual errors других длинных versions. Подготовленный WIP использует для footer тот же current buffer, что markers, с отдельными ARIA IDs.
4. Пользователь остановил эксперимент Fast Refresh, затем остановил и попытку выпуска этого WIP. Последняя точная команда: **«стоп. делай только это»**, относящаяся к документации и новому чату.
5. Никаких обновлений/остановок 14007/его БД/рабочих сервисов. Никаких real sends, новых интеграций, OpenAI/Make/DNS/VPS/merge. Предыдущие разрешения не возобновлять по архиву.

## Фактический runtime

- Рабочий `http://127.0.0.1:14007/btty`: прежний stage6/readfix, normal auth. Семь сервисов healthy; ID/image/mounts/StartedAt не изменились.
- Beta `http://localhost:14037/preview`: прежний retained stage5 container **`btty-universal-stage5-a6c31f77-preview`**, PG **`btty-universal-stage5-a6c31f77-pg`**, исходная production `.next`, BUILD_ID **`MHvofu__iAW6vkIzOj6RA`**; nginx по-прежнему направляет frontend на4200, API3000. Другой frontend не подключён.
- Конфигурация Next, ресурсы и два исходных frontend-файла внутри retained runtime возвращены к предыдущей версии после отмены. Host WIP отдельно сохранён. Docker VM прежняя:4 CPU/6 GiB; лимиты Beta восстановлены по `runtime-resources.json`.
- Новый dev-container **`btty-universal-stage5-a6c31f77-preview-frontend-dev` остановлен**. Ни dev/Fast Refresh, ни порт4301 не объявлены рабочими.
- `.next-warning-fix` в retained container — частичный отменённый вывод, **не готовый release**. Не запускать его и не переключать nginx. Старые `.next` и его BUILD_ID сохранены.
- Не выполнять cleanup/prune: отменённые outputs/cache оставлены для владельца. Исторические helper scripts могут останавливать рабочий стек; читать их перед любым будущим запуском и не применять к текущему ограничению.

Read-only proof отмены: `.local/reports/warnings-only/cancelled-proof.json`; восстановленные лимиты — `runtime-resources.json`, лог отменённой сборки — `build.log`. Эти paths приватны и доступны только в текущем локальном checkout; не публиковать env/cookies/DB secrets.

## Что действительно проверено по WIP

- 19 уникальных tests в `social-workspace.spec.tsx` PASS. После переноса hidden descriptions за пределы channel buttons повторён один regression test — PASS. Новых UI/полных API матриц не было.
- На **старом работающем** UI баг воспроизведён в отдельном собственном Chrome tab805691134: VK7217→490, counter490, markers исчезли, шесть footer errors остались. Это before-proof, не приёмка исправления.
- Собственный material **`93d303e7-d53d-45b7-b9ce-97b338123c32`**,8 recipients. Сохранена VK-версия `<p>` с490 символами: `'Текст '.repeat(81)+'тест'`. Остальные7 bodies и COMMON — исходные7217 символов, byte-identical. Approvals=0,commands=0. Пользовательские drafts/ref не reload/save.
- Доказательства: `.local/reports/preview-hot/fixture.json`, `browser-before.json`, `save-proof.json`, `tests.log`, `regression-final.log`. Не путать успешное сохранение fixture с успешным выпуском source fix.
- Для последнего этапа **только документации** требуются проверка содержания/ссылок/diff/secrets, а не повторные tests/build/DB/browser. Уже успешные неизменённые проверки переиспользовать.

## Отменённый эксперимент, чтобы не повторять

Попытка отдельного Next dev не завершила приёмку и не была подключена. Были cold dependency graph/низкие начальные memory limits и ошибка persistent cache Turbopack; дальнейшие dev configs/aliases не являются готовым решением. Старые фразы о «включённом автообновлении» не соответствуют факту. История/логи: `.local/reports/preview-hot/`, черновые scripts/configs: `.local/reports/warnings-only/abandoned-fast-refresh/`. **Не запускать и не развивать этот подход без нового прямого поручения.**

Потом была начата одна отдельная production-сборка только интерфейса14037, без остановки рабочих сервисов, в альтернативный output. Она также **отменена**; процесс сборки завершён SIGTERM, переключения не было. Реальные изменения БД/отправки/миграции не выполнялись.

## Если позже разрешат закончить предупреждения

Использовать существующий WIP и before-proof. Не перепридумывать семантику common/versions и не подменять ошибку другой версии её удалением. Сохранить draft save без обрезки текста и прежние server review/dispatch gates. Отдельно согласовать/оценить необходимый способ выпуска в рамках актуальных ресурсов и запрета остановки14007; не запускать прежний stop/build/restore pipeline. После применения проверить текущие490/длинный/490, другую version, actual account descriptions, обе темы и независимое сохранение собственного fixture. Не повторять все previews/стадии.

## Где остальная история

[README](README.md), [Editor.js](EDITORJS_SOCIAL.md), [SOCIAL workspace](SOCIAL_WORKSPACE_PREVIEW.md), отдельные `*_PREVIEW.md`, [stage6](STAGE_UNIVERSAL_6.md), [CONTENT_API](CONTENT_API.md), [CONTENT_DELIVERY_API](CONTENT_DELIVERY_API.md), [SECURITY](SECURITY.md), [LOCAL_DEVELOPMENT](LOCAL_DEVELOPMENT.md), [MIGRATION](MIGRATION.md), [DECISIONS](DECISIONS.md).

Длинные предыдущие корневые документы сохранены в `docs/btty/history/*_pre_handoff_9895c59.md`. Они содержат отменённые/завершённые разовые разрешения и не являются действующим планом работ.
