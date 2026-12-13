# Локальная разработка Бэтти на MacBook

Решение владельца от 13.12.2026: вся первоначальная разработка и тестирование выполняются на MacBook. VPS не готов; аренда, DNS и production deployment не входят в текущий этап. Выбранная схема подтверждена владельцем; отдельный репозиторий подготовлен, но исполняемая конфигурация окружения ещё не создана. Установка зависимостей, образы и запуск сейчас запрещены до подтверждения подготовительного отчёта.

## Проверенные характеристики

| Показатель | Результат |
| --- | --- |
| Модель | MacBook Pro, MacBookPro15,1 |
| CPU | Intel Core i9-9880H, 2.30 GHz |
| Архитектура | x86_64; целевая архитектура Linux-контейнеров — linux/amd64 |
| Ядра / потоки | 8 физических / 16 логических |
| RAM | 17 179 869 184 bytes = 16 GiB |
| macOS | 15.8.3, build 24H241 |
| Файловая система текущего проекта | APFS; объём около 466 GiB |
| Доступно для записи | Около 32.5 GB = 30.3 GiB; показатель изменяется |
| Swap в момент проверки | 5120 MiB всего, 4025 MiB занято |
| Docker Engine | Не доступен через текущий desktop-linux socket; состояние VM/лимиты не подтверждены |

Команды: uname -m; system_profiler SPHardwareDataType; sysctl hw.model machdep.cpu.brand_string hw.memsize hw.physicalcpu hw.logicalcpu; sw_vers; df; Python shutil.disk_usage; sysctl vm.swapusage; vm_stat; memory_pressure. Часть системных показателей прочитана вне песочницы после разрешения.

Использованный swap не доказывает текущую нехватку RAM сам по себе. memory_pressure показал 66% system-wide memory free percentage; это не количество свободных байтов для новой VM. Нет замера RSS Бэтти: она не запущена. Из-за активного swap нельзя без измерений обещать комфортную одновременную работу всех приложений и полной сборки.

## Инструменты

| Инструмент | Факт | Вывод |
| --- | --- | --- |
| Docker Desktop | 4.87.0, Docker.app установлен | Использовать существующий; не ставить параллельно Colima |
| Docker CLI | 29.7.2 | Работает команда версии |
| Docker Compose | v5.4.0 | Работает plugin; совместимость будущего файла проверять config |
| Buildx | v0.36.1-desktop.1 | Версия доступна; imagetools inspection зависает |
| Git | 2.39.5 Apple Git-154 | Есть |
| Node.js хоста | v24.19.0 | Не соответствует engines 22.23.4 исследованного Postiz |
| pnpm хоста | 11.22.0 | Не соответствует packageManager 10.6.1 |
| npm / Corepack | 11.17.0 / 0.35.0 | Есть, глобальные версии не менять |
| nvm | Скрипт есть; установлены Node 18.20.7 и 24.19.0 | Node 22 в проверенном nvm-каталоге нет |
| Command Line Tools | /Library/Developer/CommandLineTools, Apple clang 17.0.0 | Есть make/clang |
| Python | Python 3.12 в PATH | Для диагностики есть; urllib обнаружил проблему CA trust |
| Local | 10.2.0 | Существующий WordPress не менять |
| cloudflared / ngrok / Caddy | Не найдены в PATH | Сейчас не требуются; не устанавливались |
| curl / tar / shasum / rsync / ssh | Найдены в PATH | Есть базовые средства проверки и будущего переноса |
| Homebrew / Colima / Lima | Не найдены в PATH | Для выбранной схемы не нужны |

Наличие CLI не означает работающий daemon. Docker info вернул отсутствие сокета ~/.docker/run/docker.sock; Docker Desktop не запускался. Файл resource settings Docker не удалось прочитать в песочнице, запрос прерван; настройки не менялись.

## Выбранная схема

Использовать существующий Docker Desktop для Intel и отдельный Compose project btty-dev. Код находится в отдельной папке `/Users/pavelletucka/Projects/btty` вне Local Sites, iCloud и WordPress; эти персональные пути — описание рабочего места, не константы приложения.

Основная схема — приложение и зависимости в Linux-контейнерах:
- app-dev: Node 22.23.4 и pnpm 10.6.1 по закреплённому upstream; frontend/backend/orchestrator из исходников;
- PostgreSQL приложения, Redis, Temporal, PostgreSQL Temporal, Elasticsearch visibility;
- локальный proxy для одного входного адреса;
- Temporal UI и диагностические инструменты — только опционально.

Это позволяет не устанавливать второй Node на хост и не менять инструменты других проектов. Source code подключается bind mount, Linux node_modules и build caches изолируются от macOS и сохраняются отдельно. Не копировать node_modules на VPS. Не запускать root dev script вслепую: он включает extension; для Бэтти выбрать только необходимые frontend/backend/orchestrator.

Исследованный Dockerfile.dev upstream делает install и полную build; это не готовая лёгкая конфигурация hot reload. Отдельный dev target/команда и настройки кешей подготавливаются при реализации. Сейчас исполняемые compose/Dockerfile ещё не созданы.

Не запускать одновременно dev, staging и production rehearsal на этом Mac. Сначала один dev-контур; для production rehearsal остановить dev, сохранив данные. pgAdmin, RedisInsight, Spotlight, дополнительные ИИ/видеопроцессоры и Kubernetes в стартовый набор не включать. Temporal и нужную visibility-схему сохранить.

Основание: [Postiz development](https://docs.postiz.com/self-host/installation/development), [upstream dev compose](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/docker-compose.dev.yaml), [Dockerfile](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/Dockerfile.dev).

## Проверка архитектуры образов

Манифесты реестров прочитаны 13.12.2026 напрямую через анонимный HTTPS с системным curl и включённой проверкой TLS. Для всех десяти тегов подтверждены linux/amd64 и linux/arm64; для этого Mac выбирается linux/amd64 без ARM-эмуляции/Rosetta. Точные index digests сохранены в [IMAGE_MANIFESTS.json](IMAGE_MANIFESTS.json).

| Образ | linux/amd64 | Использование |
| --- | --- | --- |
| ghcr.io/gitroomhq/postiz-app:v2.26.4 | Подтверждено | Штатный runtime/reference; не заменяет образ с кодом Бэтти |
| node:22.23.4-bookworm-slim | Подтверждено | Основа dev image |
| postgres:17-alpine | Подтверждено | БД приложения |
| redis:7.2 | Подтверждено | Redis |
| temporalio/auto-setup:1.28.1 | Подтверждено | Temporal |
| postgres:16 | Подтверждено | БД Temporal |
| elasticsearch:7.17.27 | Подтверждено | Visibility |
| temporalio/ui:2.34.0 | Подтверждено | Опциональный UI |
| temporalio/admin-tools:1.28.1-tctl-1.18.4-cli-1.4.1 | Подтверждено | Опциональные tools |
| nginx:1.28-alpine | Подтверждено | Кандидат proxy |

Теги взяты из исследованного upstream/выбранной основы. Поддержка CPU не означает, что эти версии прошли security review или runtime smoke; перед реализацией проверить актуальность и закрепить согласованный digest.

Первоначальный Docker imagetools inspection завершался тайм-аутами; прямой Python HTTPS не прошёл CA verification. TLS не отключали и сертификаты не устанавливали. Через уже установленный системный curl метаданные получены успешно. Публикационные слои не скачивались, Docker daemon не запускался. Проблема Docker CLI/credential helper и Python trust store не диагностирована до первопричины; не считать её доказанной сетевой недоступностью реестров.

## Ресурсы до первого запуска

Это инженерные оценки, а не измерения запущенного Postiz:

| Статья | Начальный ориентир |
| --- | --- |
| Docker VM CPU | До 4 логических CPU, не все 16 потоков |
| Docker VM RAM | Начать с лимита 6 GiB; фактическое потребление полного dev-контура ожидается около 5–7 GiB |
| Пиковая сборка | Может потребовать больше RAM/CPU; выполнять отдельно, без второго контура |
| Прирост данных/образов/зависимостей/кешей | Ориентировочно 20–35 GiB, дополнительный запас на build 5–10 GiB |
| Запас свободного места для macOS и других задач | Оставлять минимум примерно 20–25 GiB |
| Условие начала больших downloads/install/build | Свободно минимум 60 GiB, желательно 80 GiB |

При текущих 30.3 GiB свободного места большой install/pull/build не начинать: сначала подготовить ещё около 30–50 GiB. Файлы пользователя, backups, Docker volumes и кеши не удалять автоматически.

6 GiB VM — стартовый потолок, не гарантия вместимости. Если dev упирается в OOM или растёт memory pressure/swap, остановить нагрузку и пересмотреть профиль; не увеличивать лимит до 8 GiB автоматически, отнимая RAM у Local. Если данные требуют больше, оценить сокращение опциональных процессов или режим приложения вне VM как отдельное решение после замера.

Перед запуском зафиксировать disk free, pressure/swap и состояние WordPress. Затем запускать зависимости поэтапно, измерять docker stats и host pressure; после frontend/backend/orchestrator — повторить. Для дискового образа Docker определить лимит в пределах реального свободного места; он не является зарезервированным запасом на физическом SSD. Settings → Resources → Advanced — место настройки CPU/RAM/Disk; текущие значения не изменены. [Docker settings](https://docs.docker.com/desktop/settings-and-maintenance/settings/).

## Порты и изоляция от WordPress

Полный lsof показал ControlCenter на host 5000 и 7000. Процессы WordPress в момент снимка не слушали TCP; это не разрешение занять их настроенные порты.

В локальном реестре Arbocult/arbocult.local зафиксированы Mailpit WEB 10000, SMTP 10001, PHP CGI 10002, Nginx HTTP 10003, MySQL 10004. Исключить также host 80/443 для Local router и не менять hosts/DNS, Local proxy mode, конфигурацию сайта или занятые службы.

| Назначение | Предлагаемый host bind | По умолчанию |
| --- | --- | --- |
| Бэтти через локальный proxy | 127.0.0.1:14007 | Единственный вход приложения |
| Temporal UI | 127.0.0.1:18080 | Только debug profile |
| PostgreSQL приложения | 127.0.0.1:15432 | Только диагностический override |
| Redis | 127.0.0.1:16379 | Только диагностический override |
| Temporal gRPC | 127.0.0.1:17233 | Только диагностический override |
| Frontend 4200, backend 3000, ES 9200, Temporal DB 5432 | Без host mapping | Только Docker-сеть |

Эти host-порты не найдены в снимке lsof; повторить проверку непосредственно перед bind. Внутренние 3000/4200/5000 не конфликтуют с такими же host-портами, если их не публиковать на хосте.

Compose project name и сеть/volumes изолировать префиксом проекта; убрать глобальные container_name и name: temporal-network из upstream-копии. Не использовать network_mode: host. Отключение Бэтти не должно затрагивать Local или чужие контейнеры. [Compose project names](https://docs.docker.com/compose/how-tos/project-name/).

## Сохранность данных

Для БД приложения, БД Temporal, Elasticsearch visibility и Redis persistence — явные именованные volumes. Для опубликованных media и приватных исходников — отдельные устойчивые volumes с независимым экспортом/backup. При сохранении в bind mount путь задаётся переменной и не содержит имени пользователя в репозитории.

У upstream dev compose часть Temporal volumes анонимные, а Redis не имеет persistent volume: без адаптации этот файл не является гарантией повторного подключения данных после recreate. Не копировать его без исправления хранения.

Обычный stop/start и down/up должны сохранять одни и те же именованные volumes. Смена project name может подключить пустые volumes — это не потеря старых данных, но её нужно диагностировать, а не инициализировать поверх. Не выполнять down -v, volume prune, system prune --volumes или Docker factory reset без явного разрешения и проверенной копии. [Docker volumes](https://docs.docker.com/engine/storage/volumes/).

Named volume — сохранность между пересозданиями, не backup. Экспорт БД/медиа вне Docker VM и отдельная защищённая копия ключей обязательны до реальных материалов. Docker Desktop VM не делать единственным экземпляром данных.

## Конфигурации и адреса

Проектируемые файлы будущего форка:
- compose.yaml — общие сервисы/healthchecks/volumes без опубликованных host-портов и без macOS paths;
- compose.dev.yaml — dev-команда, bind source, linux/amd64, ресурсные лимиты, host 14007;
- compose.prod.yaml — собранный release image, production restart/HTTPS/backup; без dev bind mounts;
- env/*.example — только шаблоны, реальные dev/prod secrets вне Git;
- infra/proxy и scripts — общие проверяемые средства запуска/экспорта/восстановления.

Явно выбирать base + нужный override и project name. Проверять итог docker compose config --quiet и перечень ports/mounts, не публикуя раскрытые secrets: списки портов при merge могут дополняться, а не заменяться. Production не должен случайно наследовать dev-порты и source mounts. [Merge rules](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/).

FRONTEND_URL, MAIN_URL, NEXT_PUBLIC_BACKEND_URL, BACKEND_INTERNAL_URL, DATABASE_URL, REDIS_URL, TEMPORAL_ADDRESS и storage paths задаются конфигурацией. В dev loopback — значение окружения, не литерал бизнес-логики. Внутри Docker использовать service DNS, а не localhost для соседнего контейнера. Production получает btty.ru и соответствующие внутренние адреса.

NEXT_PUBLIC_* могут фиксироваться при frontend build: перед переносом проверить конкретный путь конфигурации Postiz и при необходимости пересобрать frontend для production. Не переносить dev build с вшитым localhost. Медиа хранить по ID/key/checksum, URL формировать из media origin; у уже сохранённых абсолютных ссылок Postiz требуется адресная миграция, описанная в MIGRATION.

## Временный HTTPS и телефон

Локальный HTTP достаточен для основной разработки. Для отдельного испытания Make/OAuth/доступа телефона предусмотреть выключенный по умолчанию tunnel profile к proxy Бэтти, не к Local или техническим UI.

Кандидат — Cloudflare Quick Tunnel: домен btty.ru/DNS не меняется, получается временный HTTPS URL. Его hostname меняется, SSE не поддерживается, uptime не гарантируется. Если нужны SSE/MCP либо стабильный callback/domain verification, отдельно выбрать подходящий режим/туннель. Не обещать пригодность Quick Tunnel для любой соцсети. [Официальные ограничения](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/).

Сначала auth, import-only test key, ограниченные test data и явное включение туннеля. Интерактивный email gate нельзя ставить на путь, который должен вызвать Make/площадка автоматически. OAuth callback URLs, public media origin, trusted host/origins и WebSocket forwarding проверяются для конкретного URL; после теста выключить туннель/отозвать временные ключи. Реальные публикации по-прежнему требуют отдельного разрешения. Ничего из этого сейчас не установлено и не включено.

Для постоянных расписаний MacBook должен быть включён, не спать и иметь интернет. Локальная разработка не является обещанием круглосуточного production; менять sleep/power settings системы на этом этапе не нужно.

## Последующая переносимость

Сохраняются зафиксированные исходники/lockfile, образы и schema version; отдельно переносятся логические дампы БД, медиатека с checksum manifest и защищённые ключи. Docker.raw, node_modules и абсолютные пути Mac на VPS не копируются. Полная процедура и критерии приёмки — [MIGRATION.md](MIGRATION.md).

## Выполнено и отложено

Выполнены только read-only диагностика и документация. Не запускались Docker Desktop, контейнеры, install, pull layers, build, миграции и туннель. Не изменялись DNS, Local, Make и секреты.

Перед первым стартом ещё нужны: свободное место, доступный Docker Engine/измерение лимитов, отдельный форк/каталог, фактические dev/prod Compose-файлы, повторная сверка закреплённых manifests/digests, dry validation и затем измеряемый запуск. Архитектура образа и runtime smoke — разные проверки.

## Подготовительный аудит 13.12.2026

Аудит без удаления выполнен; доступно около 32 GiB. Таблицы путей/размеров/последствий хранятся приватно в .local/reports/DISK_AUDIT.md и JSON. Потенциальные кэши и один установочный файл дают верхнюю оценку около 7,8 GiB после отдельных проверок и разрешения; это не гарантия фактического освобождения и недостаточно для порога 60 GiB. Docker.raw не считать reclaimable cache; Engine недоступен, инвентаризация образов/контейнеров/кэша не выполнена. Ни один том или рабочий проект не является кандидатом удаления.

## Диагностика Engine после разрешения владельца

13.12.2026 Docker Desktop 4.87.0 запущен и проверен: Engine 29.7.2, linux/amd64, 16 vCPU и около 7,75 GiB RAM доступны VM. Это фактические показатели Engine, а не применённый профиль Бэтти. Файл настроек и UI не удалось прочитать из-за тайм-аутов; configured swap и остальные переключатели не подтверждены. Лимиты не менялись. Engine остановлен штатно после диагностики при отсутствии работающих контейнеров.

Очищены только два разрешённых кэша (около 3,05 GiB); Chrome оставлен открытым и не очищен по ответу владельца. Свободно около 34 GiB; порог 60–80 не достигнут. Даже предварительный Docker reclaimable не гарантирует 60 GiB. Подробный статус: [WORKSTATION_READINESS.md](WORKSTATION_READINESS.md). Не запускать Postiz и не скачивать образы/зависимости до следующего согласованного этапа.
