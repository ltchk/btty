# Первый локальный запуск Postiz v2.26.4

**14.12.2026: исходный Postiz запущен и оставлен работающим. Все 7 сервисов healthy; API bootstrap и повторная проверка после down/up пройдены. Визуальная приёмка UI пока не выполнена из-за ограничения браузерного доступа.** Оригинальный код приложения не изменён. Собранные frontend/backend/orchestrator запускаются в одном app-контейнере через PM2 и Nginx; изменения исходников требуют повторной сборки. Hot reload на этом этапе не включён.

## Конфигурация

- compose.yaml: app, PostgreSQL приложения, Redis/AOF, Temporal, PostgreSQL Temporal, Elasticsearch visibility; общая изолированная сеть и постоянные named volumes.
- compose.local.yaml: локальная source-сборка, read-only конфиги и gateway; единственный host bind 127.0.0.1:14007 → gateway:5000 → app:5000.
- infra/local/Dockerfile: Node 22.23.4 (linux/amd64), pnpm 10.6.1, PM2 7.1.4; pnpm install --frozen-lockfile и штатный pnpm run build. Образы закреплены digest.
- infra/local/entrypoint.sh: штатная Prisma schema initialization через установленную Prisma 6.5.0 db push, затем запуск процессов. Это не SQL migration history.
- infra/local/ecosystem.config.cjs и nginx.conf: команды старта исходного Postiz и reverse proxy. Локальный overlay монтирует proxy config read-only и сохраняет внешний Host вместе с портом. Лимит загрузки через proxy — 100 MiB.
- infra/local/gateway.conf: входной Nginx (переиспользует собранный образ, процессов Postiz и runtime-секретов нет); сети ingress + btty, лимит 64 MiB/0,25 CPU. Приложение подключено только к internal btty.
- .secrets/dev.env: реальные локальные пароли, JWT/encryption key, origin/port. Создаётся один раз; права 0600. Не публиковать, не заменять при наличии данных.
- .secrets/local-admin.json: учётные данные первого локального владельца после smoke bootstrap; вне Git и Docker build context.
- .local/reports/first-local-run: приватные журналы, ресурсные замеры и результаты тестирования.

Docker Desktop: явно настроены Cpus=4, MemoryMiB=6144. Доступная память Engine меньше 6 GiB из-за расходов VM. Предыдущий settings-store сохранён приватно; остальные параметры не менялись. Перезапуск Docker выполнялся при отсутствии работающих контейнеров других проектов.

## Команды

Из корня отдельного репозитория Бэтти:

```sh
./scripts/btty-local init
./scripts/btty-local config
python3 infra/local/run-monitored.py pull
python3 infra/local/run-monitored.py build
python3 infra/local/run-monitored.py up
./scripts/btty-local status
```

init повторно не генерирует пароли. config выполняет только quiet validation; обычный docker compose config раскрывает значения секретов, поэтому его вывод не публиковать. pull загружает только пять сервисов зависимостей; app/gateway используют один локально собранный образ. Базовые images закреплены tag+digest. Сборка выполняется отдельно от работающего стека.

Обычная остановка/старт, без удаления данных:

```sh
./scripts/btty-local stop
./scripts/btty-local up
./scripts/btty-local logs
```

Перезапуск своих контейнеров:

```sh
./scripts/btty-local restart
```

Команда down снимает только контур btty-dev и его сеть, сохраняя named volumes. Не добавлять -v и не применять глобальные prune/reset. Tuzemun и Local не входят в этот Compose project.

## Порты и данные

Публикуется только http://127.0.0.1:14007. Backend 3000, frontend 4200, orchestrator 3002, PostgreSQL 5432, Redis 6379, Temporal 7233 и ES 9200 доступны только внутри сети. Они не занимают одноимённые порты macOS. Local 80/443/10000–10004 и Tuzemun не меняются.

Named volumes с префиксом btty-dev_: postgres-data, redis-data, temporal-db-data, elasticsearch-data, uploads. Реальные имена смотреть docker volume ls с фильтром Compose project. Медиа внутри app — /uploads. Смена project name подключит другие тома; не воспринимать пустую БД как потерю прежней.

Локальная сеть internal=true: исходящий доступ app/worker к внешним площадкам закрыт. Реальных provider credentials, email, ИИ и платежей нет. NOT_SECURED=true — штатный HTTP режим для loopback; будущий публичный HTTPS deployment требует отдельной конфигурации и сборки с новым public origin. NEXT_PUBLIC_* могут фиксироваться при build.

## Приёмка

После готовности стека:

```sh
python3 infra/local/smoke.py bootstrap
python3 infra/local/smoke.py verify
```

Bootstrap создаёт локального владельца admin@btty.local и workspace BTTY Local. При пустой БД DISABLE_REGISTRATION=true допускает первого владельца через API и затем закрывает регистрацию. Страница регистрации при этом закрыта изначально; bootstrap выполняет разрешённую первую регистрацию через API. Email provider не задан, активация не требуется; email recovery не проверяется. Повторный запуск использует приватно сохранённые credentials.

Для проверки черновика требуется Integration Postiz. Smoke создаёт явно названную LOCAL TEST - cannot publish запись Telegram с заведомо недействительным токеном и несуществующим channel ID. OAuth/Bot API не вызываются; никаких publish/schedule/now команд нет. Внешний доступ закрыт также на уровне Docker-сети. Это синтетические данные для проверки редакционного API, не подтверждение работающего Telegram-коннектора.

Тесты проверяют регистрацию/логин, owner/workspace, закрытие последующей регистрации, загрузку синтетического PNG, создание и редактирование DRAFT, calendar API, media checksum и HTTP app pages. После перезапуска verify проверяет те же ID, содержимое, состояние и файл. Визуальная browser/UI приёмка не выполнена: управляемый браузер отклонил открытие loopback по политике доступа. Другой браузер/автоматизация для обхода не использовались. HTTP/JSON тесты не являются визуальной проверкой редактора/календаря.

## Ресурсы и ограничения

run-monitored.py сохраняет host free disk, pressure/swap и docker stats. Перед тяжёлой фазой требуется минимум 60 GiB свободно и подтверждённый бюджет VM 4 CPU/6 GiB. Фаза прерывается при свободном месте меньше 25 GiB либо устойчивом critical memory pressure; лимиты автоматически не повышаются. Данные в volumes не удаляются.

Система на этом этапе является исходным Postiz. Серверный approval guard, импорт Make, карточки объектов и собственные бизнес-статусы Бэтти ещё не реализованы. Реальные подключения и публикации запрещены текущим этапом. Закрытая сеть, фиктивный канал и отсутствие действительных credentials обязательны до отдельной приёмки.

## Сбой DNS BuildKit

При установке возник EAI_AGAIN только внутри BuildKit, тогда как тот же npm tarball вернул HTTP200 с Mac и из обычного контейнера. build-network.py перед каждой сборкой получает свежий IPv4 registry.npmjs.org из DNS Mac и создаёт игнорируемый .local/build-network.compose.json с build.extra_hosts. Это не меняет DNS macOS/домена и не применяется к runtime-сети. TLS и lockfile integrity остаются включены; версии пакетов не менялись. Подробный ndjson-журнал pnpm и HTTP timeout помогают отличать сетевой сбой от нехватки RAM.

## Исправления конфигурации первого старта

- Healthcheck Temporal должен обращаться к `temporal:7233`: сервер слушает адрес контейнера, а не 127.0.0.1. Namespace default и схемы созданы штатным auto-setup.
- Nginx под PM2 не мог открыть /dev/stdout: stdout процесса PM2 — socket. Внутренний proxy пишет в /proc/1/fd/1 и /proc/1/fd/2 PID1. Внешний gateway запускается напрямую, использует обычные /dev/stdout/stderr.
- Docker Engine 29.7.2 сохранял HostConfig.PortBindings, но возвращал пустой NetworkSettings.Ports для app, подключённого только к internal bridge. Добавлен отдельный gateway в ingress + internal сети. Сервис app/worker не получает внешнюю сеть. Такой подход соответствует [официальной схеме нескольких сетей Docker](https://docs.docker.com/engine/network/); наблюдение аналогично [обсуждению Moby #53256](https://github.com/moby/moby/discussions/53256). Это наблюдение конкретного Engine, а не универсальная гарантия поведения всех версий.
- При обновлении запускающего shell-файла во время его исполнения возникла EOF-ошибка уже после готовности сервисов. Файл проверен `sh -n`; дальше изменения launcher выполняются только вне запущенной команды. Это не ошибка исходного Postiz.

## Первый вход

Открыть на MacBook http://127.0.0.1:14007/auth/login. Email: `admin@btty.local`. Уникальный пароль хранится в локальном файле `.secrets/local-admin.json`, поле password. Он не опубликован и не находится в образе. Workspace `BTTY Local` уже создан. Единственный канал `LOCAL TEST - cannot publish` — синтетическая fixture для проверки черновика, не подключённая соцсеть. Не пытаться публиковать через неё.

На телефоне этот loopback URL не откроет MacBook. Туннель/публичный доступ не включались. Сначала требуется отдельная визуальная приёмка владельцем на Mac; интерфейс upstream оставлен на исходном языке/дизайне.

## Фактические результаты 14.12.2026

| Проверка | Результат |
| --- | --- |
| Исходная версия | v2.26.4 / 2174aebd2a17663f7617c6e84d481e81a67130d0; apps/libraries/package.json/lockfile не изменены |
| Install и сборка | Frozen lockfile, 3533 пакета, frontend/backend/orchestrator успешно; Node 22.23.4, pnpm 10.6.1 |
| Runtime версии | Next 16.4.6, Nest 11.2.7, Prisma 6.5.0, PostgreSQL 17.12, Redis 7.2.17, Temporal 1.28.1, Temporal PostgreSQL 16.16, Elasticsearch 7.17.27 |
| Инициализация | Prisma db push и Temporal auto-setup прошли; это штатный schema push, не отдельные SQL migration files |
| Регистрация / workspace | Локальный SUPERADMIN admin@btty.local, BTTY Local; повторная регистрация закрыта |
| Авторизация | Login и защищённый /api/user/self с cookie подтверждены |
| Медиа | Синтетический PNG загружен через public API, HTTP чтение и SHA-256 совпадают |
| Черновик | Создан type=draft, текст изменён и сохранён; состояние DRAFT, publishedAt/releaseURL пусты |
| Данные редактора | /api/posts/:id возвращает сохранённое содержимое; визуальные действия редактора не проверены |
| Календарь | /api/public/v1/posts по диапазону дат содержит тот же post ID; визуальный календарь не проверен |
| API авторизация | Верный ключ принят, неправильный отклонён |
| HTTP страницы | /auth/login и авторизованная / возвращают HTML/200; это не browser rendering test |
| Сохранность | Выполнен down без -v, затем up; все 11 verify-проверок прошли на прежних ID/тексте/media checksum |
| Здоровье | 7 healthy, OOMKilled=false и Docker RestartCount=0 после пересоздания |
| Приватность контекста | В app отсутствуют /app/.secrets, /app/.local и /app/.env |
| Защищённые ресурсы | Все 29 прежних image references сохранены, контейнер Tuzemun с прежним ID остаётся exited, прежний том существует |

Приватные протоколы: `.local/reports/first-local-run/`: smoke-bootstrap-results.json (12 проверок первой версии harness), smoke-verify-results.json (11 расширенных проверок после down/up), FINAL_DIAGNOSTICS.json, STEADY_RESOURCES.json, VERSIONS.json, HOST_FINAL.txt, журналы сборки/старта и runtime. Bootstrap и verify имеют разные наборы: позже добавлены защищённая сессия, чтение редактора и отрицательный API-key test. Секреты и fixture state не публикуются.

## Фактические ресурсы

Docker VM: 4 CPU, 6144 MiB configured, около 5,78 GiB Engine MemTotal. Три коротких установившихся замера после приёмки: контейнеры суммарно **1,96–1,97 GiB RAM**, CPU **10,99–17,32% одного логического ядра** (в docker stats 100% = одно ядро; это не процент всего Mac). App около 1,12 GiB, ES около 517 MiB, Temporal около 210 MiB; остальные заметно меньше. Эти замеры не являются нагрузочным тестом и не включают весь расход Docker VM/macOS.

Свободно **около 63,0 GiB (67,7 GB)** после сборки и runtime. Первый собственный pre-pull snapshot показывал 91,77 GiB; разница около 28,8 GiB включает образы, несколько попыток source build/cache и изменения swap/других системных данных. Её нельзя целиком считать размером приложения или безопасно удаляемым кэшем. Локальный app image по docker inspect — 1 624 451 473 bytes; gateway переиспользует его.

macOS memory pressure оставался normal (1); в итоговом снимке swap занят около 5554 MiB из 6144 MiB. Во время source build в VM использовался swap, но сборка завершилась без OOM; критический host pressure и дисковый stop threshold не срабатывали. Во время работы Local/браузеров не запускать параллельную полную сборку; повторно измерять состояние, не повышать лимиты автоматически.

## Оставшиеся ограничения и журналы

Блокирующих runtime-ошибок после исправлений конфигурации не выявлено, все healthchecks и API verify прошли. В журналах остаются объяснимые сообщения: activity-only очереди провайдеров предупреждают No workflows registered; auto-setup Temporal при повторном старте встречает существующие namespace/search attributes (в PostgreSQL возможен duplicate namespace key); Elasticsearch не скачивает необязательную GeoIP-базу в закрытой сети и предупреждает об устаревшем template API. Это не подтверждает доставку публикаций или работоспособность конкретной площадки. Все эти сообщения сохранены приватно, а не скрыты.

Визуальная проверка UI, работа на телефоне, реальная отправка, OAuth/callbacks, большие видео, нагрузка и восстановление из независимого backup **не проверены**. SMTP/ИИ/платежи не настроены, восстановление пароля по email недоступно. Бизнес-модули/серверное согласование Бэтти отсутствуют. Следующий шаг — владелец входит на Mac и подтверждает дальнейший этап; самостоятельно начинать разработку собственного функционала нельзя.
