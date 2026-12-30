# Локальная разработка Бэтти на MacBook

## SOCIAL Beta на 14007

Единственный постоянный экземпляр — `btty-dev` на [14007](http://127.0.0.1:14007/btty). Использовать штатный вход. Прежний предпросмотр 14037 и его БД остановлены и сохранены. Новые экземпляры только по просьбе Павла. Изолированная БД допустима для проверки рискованной миграции.

Перед изменениями сверять [действующие правила](../../AGENTS.md), [аудит действующей Beta](PROJECT_AUDIT.md) и [протокол переноса](SESSION_HANDOFF.md#перенос-social-beta-на-14007).

## Подготовленная сборка из Git

Конфигурация подготовлена в `btty/editorial-core`. На 14007 продолжает работать прежний образ `social-beta-1c5e602` с действующим шлюзом и подключённым модулем быстрых команд. Новая сборка и переключение требуют отдельных поручений.

- [scripts/btty-local](../../scripts/btty-local) берёт полный SHA текущего HEAD и выбирает `btty/postiz-local:source-<SHA>`. Сборка требует чистого дерева. Запуск использует готовый образ с `--no-build --pull never`. Для сборки, проверки и запуска используется один набор файлов Compose. Дополнительный файл DNS npm применяется только при сборке.
- [Dockerfile](../../infra/local/Dockerfile) использует Node 22.23.4 по digest, Debian Bookworm из снимка на дату первичной установки, pnpm 10.6.1 и PM2 7.1.4. Зависимости устанавливаются по `pnpm-lock.yaml` с `--frozen-lockfile`. Prisma Client генерируется штатным Prisma 6.5.0 из дерева зависимостей. Backend, orchestrator и frontend собираются последовательно. SHA записывается в метку `org.opencontainers.image.revision`.
- [Локальный Compose](../../compose.local.yaml) передаёт Photon и OpenStreetMap до сборки Next.js. Параметры карты, мобильная панель, Editor.js, HEIC и WordPress используют исходники приложения. [Новый шлюз](../../infra/local/gateway-source.conf) входит в образ. Он обслуживает только обратный прокси. Прежний `infra/local/gateway.conf` остаётся подключён к работающей Beta.
- [Профиль Polza.ai](../../infra/local/polza.compose.yaml) подключается автоматически при наличии `.secrets/polza-14007/project.env`. В этом файле с правами 0600 хранится только `BTTY_POLZA_ORG_ID`. Для текущего проекта значение сверено с работающим приложением. Файлы `relay`, `master` и каталог `data` остаются локальными. Перед запуском проверить наличие этих путей. На чистом checkout без привязки проекта работает базовый состав из семи служб. В новом образе `quick-commands.ts` входит в серверную сборку, реле использует тот же образ. Платная интеграция остаётся отключённой.
- Только `127.0.0.1:14007` доступен на хосте. Сеть приложения закрыта, реле имеет собственную внешнюю сеть. Тома действующего проекта сохраняются. Проверять конфигурацию через `scripts/btty-local config`, без вывода секретов. Проверены базовый состав, состав с реле и вариант с настройкой DNS. Доступность снимка Debian, установка пакетов и результат сборки ещё требуют проверки.

## Сборка с готовыми зависимостями

Для локальной разработки предусмотрен режим `scripts/btty-local build-reuse`. Он использует только проверенный образ `social-beta-1c5e602` с фиксированным ID. [Рецепт сборки](../../infra/local/Dockerfile.reuse) сверяет lockfile, manifests, настройки pnpm и схему Prisma. Исходники и выходные каталоги приложения заменяются в новом слое. Backend, orchestrator и frontend компилируются заново без установки пакетов. [Слой Compose](../../infra/local/compose.reuse.yaml) отключает сеть при сборке. Приложение, шлюз и реле используют один тег с полным SHA. Обычная конфигурация запуска остаётся общей для обоих режимов.

Перед запуском проверить чистоту дерева, соответствие пакетов и доступный ресурс. Режим требует отдельного поручения, свободного места от 40 ГиБ и бюджета до 8 ГиБ. При остановленном стеке встроенный монитор проверяет диск, давление памяти и swap. Аварийный порог 25 ГиБ действует всегда. Для сборки с готовыми зависимостями дополнительно контролируется расход 8 ГиБ от старта. Логи и замеры хранятся в `.local/reports/first-local-run/reuse-<SHA>*`. Сборка не переключает 14007.

Холодная сборка `scripts/btty-local build` с установкой по lockfile и порогом 60 ГиБ обязательна перед переносом на VPS. Текущая проверка с готовыми пакетами её не заменяет.

## Порядок следующего этапа и откат

1. Перед разрешённой сборкой проверить свободное место, память и swap. Порог холодной сборки 60 ГиБ. Предусмотрен резерв до 28 ГиБ. При отдельном согласовании остановить текущий стек на время тяжёлой фазы. Использовать `infra/local/run-monitored.py` с классом `cold` и ожидаемым ростом 28 ГиБ. Проверить образ, версию, параметры карты, наличие серверного модуля и результаты целевых тестов до переключения.
2. Перед переключением проверить актуальную резервную копию, историю миграций, состав томов и старый image ID. `entrypoint.sh` вызывает миграционный контроль при запуске. При расхождении схемы остановиться и согласовать отдельно. Переключать только 14007 с сохранением томов. Проверить вход, черновики, версии, медиа, предпросмотры, WordPress, геопозицию, мобильную панель и состояние быстрых команд.
3. Для возврата сохранить старые образы `social-beta-1c5e602` и `editorial-j1-5`, действующий `infra/local/gateway.conf`, приватный `.local/polza-14007/overlay.yaml` и связанный JS. Исходные `compose.local.yaml` и `infra/local/polza.compose.yaml` доступны в Git на `14934c7`. При согласованном откате восстановить их во временные локальные файлы и передать Compose вместе с базовым `compose.yaml` и прежним приватным слоем, с корнем проекта в репозитории. Проверить состав без раскрытия секретов. Использовать тот же проект `btty-dev`, без пересоздания томов, сборки и скачивания образов.

## История до рабочего внедрения этапа6

Актуальная конфигурация на 14.12.2026. Владелец разрешил первый локальный запуск исходного Postiz v2.26.4; подготовительная очистка завершена. Рабочий каталог — `/Users/pavelletucka/Projects/btty`. Результаты приёмки — [FIRST_LOCAL_RUN.md](FIRST_LOCAL_RUN.md), текущий этап — [PROJECT_STATUS.md](../../PROJECT_STATUS.md). Старые запреты install/pull/start в исторических аудитах заменены этим разрешением; остальные ограничения действуют.

## Компьютер и инструменты

MacBookPro15,1, Intel i9-9880H, 8 ядер/16 потоков, x86_64, 16 GiB RAM, macOS 15.8.3. Docker Desktop 4.87.0, Engine 29.7.2, Compose 5.4.0. Docker VM настроена на **4 CPU / 6144 MiB**; Engine видит около 5,78 GiB доступной RAM.

Node 24.19.0 и pnpm 11.22.0 на Mac не менялись. В контейнере — закреплённые Node 22.23.4 и pnpm 10.6.1. Все используемые контейнеры — linux/amd64, без эмуляции ARM. Метаданные исходной проверки архитектур — [IMAGE_MANIFESTS.json](IMAGE_MANIFESTS.json).

## Реализованное окружение

Один Compose project `btty-dev`, шесть сервисов: app (frontend/backend/orchestrator/NGINX через PM2), PostgreSQL приложения, Redis, Temporal, PostgreSQL Temporal, Elasticsearch visibility. Опциональные UI, Kubernetes, cloudflared и дополнительные инструменты не устанавливались.

`compose.yaml` задаёт сервисы/volumes/healthchecks и закрытую сеть; `compose.local.yaml` — локальную source build, loopback-порт и read-only proxy config. `infra/local/` содержит Dockerfile, entrypoint, PM2, healthcheck, генераторы конфигурации и smoke-проверку. Исходники приложения и lockfile upstream не изменены. Это первая собранная установка: hot reload пока отсутствует, изменение исходников требует пересборки. Сборку и полный runtime не выполнять одновременно при бюджете VM 6 GiB.

Команды запуска/остановки, версии образов, размещение данных и результаты тестирования подробно описаны в [FIRST_LOCAL_RUN.md](FIRST_LOCAL_RUN.md). Самостоятельно созданный `compose.yaml` не является готовым production deployment: публичные HTTPS, исходящий доступ, production credentials и backup/restore требуют отдельного этапа.

## Порты и сохранность

Единственный host bind — `127.0.0.1:14007` → app:5000. PostgreSQL 5432, Redis 6379, Temporal 7233, ES 9200, frontend 4200, backend 3000 и orchestrator 3002 не публикуются на Mac. Local 80/443/10000–10004 и существующие host 5000/7000 исключены. Ни один сервис Tuzemun не запускается и не удаляется.

Пять named volumes `btty-dev_`: `postgres-data`, `redis-data`, `temporal-db-data`, `elasticsearch-data`, `uploads`. Перезапуск и `down` без `-v` сохраняют их; смена project name подключит другое хранилище. Запрещены `down -v`, глобальные prune, reset и удаление Docker.raw. Volumes не заменяют независимый backup; restore rehearsal ещё предстоит до реальных материалов.

`.secrets/dev.env` содержит пароли БД/Redis, JWT и encryption key, `.secrets/local-admin.json` — пароль локального владельца. Файлы 0600, не входят в Git и Docker build context. Не выводить полный `docker compose config`, env или HTTP cookies в публичные логи. Не менять существующие ключи после появления данных.

## Ресурсы и ограничения

Постоянная политика, утверждённая владельцем на D: минимум40 GiB перед обычной разработкой/сборкой на существующей базе, минимум60 GiB перед clean install/крупными операциями/перестроением окружения, аварийная остановка при≤25 GiB. `run-monitored.py` проверяет также бюджет ожидаемого пика: входной минимум=max(политика,25+ожидаемый прирост+5 GiB запаса). Для cold/pull или оценки≥10 GiB требуется60. Передавать осмысленную оценку `--expected-growth-gib`; обычный build по наблюдениям A–D оценён6 GiB, тест/малый backup —1 GiB. Более крупные входящие медиа требуют иной оценки. Если запаса недостаточно — отдельное разрешение, автоматической очистки нет.

Проверяются настройки VM4 CPU/6 GiB и отсутствие работающего BTTY при build. Мониторируются disk/pressure/swap/stats, при устойчивом critical pressure останавливается собственная нагрузка. Значения из исторических handoff B/C ниже отражают прежнюю политику, не действующие пороги. Состояние macOS и места перепроверять перед каждой фазой.

Сеть runtime `internal=true` закрывает исходящий доступ. Нет действительных токенов площадок, SMTP/AI/платежей; тестовый Telegram Integration использует явно недействительный токен и вымышленный channel ID. В исходном Postiz пока нет обязательного серверного согласования Бэтти. Реальные подключения и публикации не разрешены.

## Адреса, телефон и перенос

Origin задаётся в `.secrets/dev.env`, затем передаётся runtime и frontend build. Внутренние сервисы используют service DNS. Нельзя переносить dev build с loopback URL на production; NEXT_PUBLIC_* перепроверить при новой сборке. Абсолютные ссылки на медиа требуют адресной миграции.

Loopback доступен только на этом MacBook; со смартфона адрес 127.0.0.1 указывает на сам телефон. HTTPS-туннель пока выключен, инструменты туннеля не устанавливались. Для отдельной будущей проверки нужен ограниченный доступ только к Бэтти, тестовые ключи и проверка callback/media URL/SSE; DNS btty.ru не менять. Нельзя открывать через туннель Local, БД или технические UI.

Первоначальная разработка остаётся локальной. Перенос выполняется по [MIGRATION.md](MIGRATION.md): закреплённый release, остановка изменений, логические DB dumps, media checksums, защищённые ключи, решение по Temporal history, restore и сверка до отправки. Не копировать Docker.raw/node_modules/кэши. VPS и DNS — только после отдельного решения. Mac должен быть включён и не спать для расписаний; локальный запуск не обеспечивает круглосуточную эксплуатацию.

## Редакционное ядро — этап A, 14.12.2026

План утверждён владельцем; текущая реализация ограничена безопасностью и БД. Актуальный отчёт — [STAGE_A.md](STAGE_A.md), согласованные следующие этапы — ../../BACKLOG.md. Объекты, независимые варианты без Integration, импорт и согласования пока не реализованы. На A сервер запрещает внешнюю отправку для всех организаций; API now/schedule возвращает BTTY_PUBLISHING_DISABLED. Реальные подключения, Make, WordPress и production не изменяются. Визуальная проверка исходного календаря/редактора/списка интеграций выполнена владельцем по сообщению в чате; проверка новых экранов не заявляется.

## Актуальный результат B — 14.12.2026

Этап B локально завершён: Case/Master Article/history/source pointers и session API реализованы. Отчёт — [STAGE_B.md](STAGE_B.md), текущий статус — [PROJECT_STATUS.md](../../PROJECT_STATUS.md). Новые frontend экраны — будущий E, derivatives/import/media — C, обязательный Content Sync Agent и разрешённая отправка — D. Guard A сохраняет полный запрет внешней отправки. Сам Agent/OpenAI/реальные каналы/Make/WordPress/DNS/production не подключались. Перед C ждать подтверждения владельца.

Чистая установка зависимостей после восстановления Docker Hub и off-Mac backup/restore обязательны до промышленной эксплуатации; текущие derived source builds и локальные backups этого не доказывают. Разовый ресурсный флаг B имеет floor40; постоянный minimum60 в AGENTS не изменён.

## Диагностика C

Unit: docker network-none source-tests.sh; backend typecheck: stage-c-typecheck.sh (build tsconfig); prebuild PostgreSQL tests: stage-c-prebuild-tests.sh с verified restored database и dedicated media volumes. Финальные compiled tests: stage-c-integration.py; actual API: stage-c-http.py; миграция: stage-c-db.py rehearse/apply/verify; full build: run-monitored.py build --report-stage stage-c при остановленных сервисах. Все вспомогательные scripts не печатают DATABASE_URL/токены. До production — отдельный off-Mac backup/restore и clean dependency install после восстановления Docker Hub.

Final C evidence: runtime-source check, persistence-checks.json (отдельно от resource persistence-result.json), restart now/schedule canaries; reports остаются private. `disk-audit.py` выполняет только read-only du/Docker metadata и пишет .local отчёт. См. DISK_USAGE.md; не выполнять очистку/40-порог автоматически. Завершение C разово контролировалось55 GiB, обычный инженерный минимум60 сохранён.


## Приёмка D

Актуальная политика40/25/60 выше supersedes старые B/C minimum60 statements. Результаты/команды/backup paths — STAGE_D.md. Собственный image editorial-d,7 healthy после stop/up,PM2 четыре процесса online. D persistence проверяет принятые B/C данные, approvals/intents/attempts/UNKNOWN/manual и4 будущих fake commands. Source check сравнивает56 файлов. Для final process check использовать PM2 CLI jlist и выводить только name/status: pm2 глобальный CLI, require('pm2') из /app не является доступной локальной зависимостью; это не ошибка приложения. Полный pm2/env output содержит secrets, не выводить его в чат/коммит.

## E — воспроизведение проверок

`infra/local/stage-e-check.py` запускает frontend/unit/types/backend/PG/security в отдельном bounded container, без install/pull. `stage-e-http.py` повторяет B–D HTTP matrix и E read/CAS/tenant projections; `stage-e-demo.py` создаёт или продолжает только явно названное демо через обычную session API, не перезаписывая завершённый объект. Локальные credentials/промежуточный progress — исключённые `.secrets/.local`.

Fixtures можно создать существующим macOS clang/AVFoundation: скомпилировать `stage-e-fixtures.m` с Foundation/AVFoundation/CoreVideo/CoreGraphics/ImageIO/CoreMedia в `.local/fixtures/stage-e/encoder`, запустить с каталогом `.local/fixtures/stage-e`. Оператор создаёт только недостающие явно названные demo PNG/MP4 и сохраняет существующие. Сеть и новые packages не нужны. Не использовать реальные материалы клиентов.

`stage-e-owner-persistence.py capture|verify` сравнивает доступные владельцу демонстрационные карточки, точные редакции, результаты и SHA256 всех исторических media bytes через обычную login/session API. `stage-e-persistence.py` проверяет также принятые B/C/D fixtures; `stage-e-runtime-check.py` сверяет runtime source hashes и отсутствие private paths/OpenAI key. Скриншоты получают только из фактически работающего браузера. Resource policy40/25/60 и Docker4/6 сохраняются.
