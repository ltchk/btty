# J1.1 — оболочка A, навигация и темы

Статус: реализовано и локально проверено. Ветка `btty/editorial-core`, база `c5be38c`. Следующий J1.2 не начат и требует подтверждения владельца. Режим C относится к J1.3, сейчас не реализуется.

## Что изменилось

- Для точного `/btty` и `/btty/*` работает одна оболочка A: sidebar, компактный header, breadcrumbs, выбор рабочего пространства, тема, уведомления. Прежняя горизонтальная глобальная навигация Бэтти удалена.
- На телефоне — drawer и нижние Обзор/Объекты/Согласование/Календарь; меню получает фокус, блокирует фоновые прокрутки, закрывается по Escape. На планшете sidebar компактна.
- Общие Postiz providers, billing gate, impersonation, timezone и media overlays сохранены. `/launches`, `/media`, `/settings` используют штатную оболочку; дополнительные native функции доступны через меню с прежними role/billing фильтрами.
- OrganizationSelector использует прежний `/user/change-org`, получил доступное select-представление для Бэтти. Отмена при dirty происходит до POST; server/network failure сохраняет открытый материал; при успехе полный reload сбрасывает предыдущую организацию и формы. Во время редакционной операции переключение заблокировано.
- Токены/системный шрифт ограничены `.btty`; существующая cookie `mode` и светлая/тёмная темы переиспользуются. Глобальный дизайн Postiz не менялся.

Это **оболочка**, а не завершённый редизайн внутренних экранов. Обзор/каталог/карточка, toolbar редактора, media/review/calendar пока сохраняют функциональную реализацию E. Их компоновка меняется только в соответствующих J1.2–J1.5. Пока «Медиатека» и «Настройки» ведут в существующие native routes, без заглушек и новых недействующих API.

Файлы: новые `components/btty/{shell,navigation,icons}.tsx`; адаптированы `btty/layout.tsx`, `ui.tsx`, `unsaved.ts`, `btty.css`. Оригинальные точки Postiz — `new-layout/layout.component.tsx` и `layout/organization.selector.tsx`; подробности ADR-033 / UPSTREAM_TOUCHPOINTS.md. `api.tsx`, backend, Prisma, миграции, Temporal, guards и publishing logic не изменены.

## Проверки и фактические результаты

| Проверка | Результат |
| --- | --- |
| Новые shell tests | 11 PASS: prefix/active route, native permissions, сохранность content, mobile Escape, dirty cancellation до запроса, отказ смены org, busy state. |
| Новые layout tests | 6 PASS: BTTY/native routes, общие providers/media/payment boundary, отсутствие обхода billing gate через выбор оболочки. |
| Existing frontend regression | 16 PASS: catalog/review/media/article-editor. Успешные независимые suites повторно не запускались. |
| Frontend TypeScript | `tsc --noEmit` exit0. |
| Production frontend | Одна успешная сборка Next.js в производном image, exit0; compile/typecheck/prerender завершены. Backend/orchestrator и зависимости переиспользованы из принятого E. |
| Session/tenant/security HTTP | 14/14 после запуска нового image: session/reader rights, чужой объект, допустимая и поддельная org, CSRF, запрет reader review write, native now/schedule deny-all, unchanged case. |
| Runtime sources/privacy | 77 исходников/контрольных файлов совпали с checkout, private paths отсутствуют, OpenAI key отсутствует. |
| Сохранность данных | До/после запуска нового image совпали число строк и отпечатки всех17 проверенных BTTY/native Post/Media/Integration таблиц. |
| Сервисы | 7 healthy,4 PM2 online, у PM2 restart count0 на проверке запуска; приложение14007 доступно. |

Frontend команды выполнялись на принятой dependency базе E в изолированном контейнере без сети, с `jest.config.btty-frontend.cjs`. Первый общий запуск выявил лишний eager import оболочки из UI primitives; он устранён, повторены только затронутые4 suites. Layout test выявил CommonJS import-order проблему `dynamic`, исправлено расположение import, повторена только эта suite. Это не повлекло повторения всей матрицы A–E.

После сборки API-проверка один раз была запущена до готовности gateway и не выполнила ни одного теста (connection refused). После завершения Compose wait повторён только HTTP шаг:14 PASS. Runtime fingerprints и успешные suites повторно не прогонялись.

## Браузерная проверка

Проверялось **реальное приложение14007**, не прототип14017. На1440px — одна BTTY оболочка, отсутствует native `#left-menu`; в `/launches`, `/media`, `/settings` наоборот — native menu присутствует, BTTY chrome отсутствует. Прямая ссылка на существующий «Демо · Берёзовый парк» открывается, текущая сессия/материалы читаются. Обе темы и меню native функций фактически просмотрены.

На390/768/1024/1440px у обзора `scrollWidth == innerWidth`. Проверены mobile drawer aria-modal/focus/scroll lock/Escape и нижняя навигация. Console errors:0. В основной браузерной сессии доступно одно рабочее пространство; реальное переключение двух существующих тестовых пространств проверено HTTP, отмена dirty/отказ сервера — component tests. Не заявляется полный browser cross-org сценарий с двумя аккаунтами. Keyboard/zoom/реальная экранная клавиатура и полный визуальный цикл внутренних экранов остаются J1.6.

Сохранены6 JPEG: оболочка light/dark на1440 и390px, mobile drawer и существующая карточка в новой оболочке. Артефакты и `browser-checks.json` — `outputs/stage-j1-1` текущей задачи. Никаких публикаций/подключений/изменения рабочих материалов через браузер не выполнялось; исходная тёмная тема возвращена.

## Безопасность, ресурсы и ограничения

Сервер A–E не менялся: сохраняются deny-all реальных провайдеров, точные approvals, независимый dispatch, CSRF/CAS/idempotency/tenant checks, final gate и UNKNOWN без blind retry. Историческая полная матрица безопасности A–E переиспользуется для неизменённых серверных исходников; сегодняшние целевые проверки перечислены выше, не выдаются за повтор полного серверного прогона.

Working DB writes и миграций не было. HTTP POST `/user/change-org` меняет только тестовую cookie в ответе, исходный controller БД не пишет. Остальные POST были отрицательными проверками. Резервная копия/restore для миграции не требовались; старые backups/volumes/данные не удалялись. До production остаются off-Mac encrypted backup/restore и clean install после восстановления Docker Hub.

Docker4CPU/6GiB сохранён; тестовый контейнер ограничен2CPU/3GiB и остановлен. Для build временно остановлены только app/gateway, затем запущены оба. Новый `Dockerfile.frontend-incremental` использует E image `sha256:3a11f80da25b5029613f615e7a4ad39bc48e9472e195766f721f455753b5e9f4`, копирует frontend src и выполняет Next build с `--network none`. `compose.local.yaml` указывает `btty/postiz-local:editorial-j1-1`. Production не менялся.

Ресурсный monitor: оценка дополнительного расхода3GiB, entry floor40/emergency25, start47,50GiB, минимум46,14GiB, final50,07GiB, pressure normal. Автоматических очисток нет. Сборка Next заняла около14,4 минуты до экспорта image; она выполнена один раз. Новые зависимости не устанавливались. Секреты проверяются в изменённом/новом объёме перед commit; приватные логи, cookies и fixture keys остаются вне Git.

## Самостоятельная приёмка и следующий шаг

1. Открыть http://127.0.0.1:14007/btty: проверить одну sidebar, тему и текущую организацию.
2. Перейти в Объекты и открыть существующую карточку; данные и функции E должны оставаться доступны.
3. Через «Функции Postiz» открыть календарь; проверить, что вернулась штатная оболочка. Аналогично доступны медиа и настройки.
4. На телефоне проверить меню и нижнюю навигацию. Внутренние экраны пока не соответствуют окончательной компоновке A — это следующие подэтапы.

После отчёта J1.1 остановка. Следующее разрешение — только J1.2 (обзор, каталог и карточка A). J1.3/C, F/G, внешние интеграции и merge не начинаются автоматически.
