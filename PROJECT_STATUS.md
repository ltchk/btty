# Текущее состояние Бэтти

Обновлено: **14.12.2026**. Первый локальный исходный Postiz **v2.26.4 запущен**, API-приёмка и сохранность после пересоздания контейнеров подтверждены. Приложение оставлено работающим. Визуальная UI-приёмка остаётся открытой: управляемый браузер не разрешил открытие loopback, обход не выполнялся.

Адрес только на MacBook: **http://127.0.0.1:14007**. Email `admin@btty.local`; пароль — в `.secrets/local-admin.json` (локально, вне Git/образа). Workspace BTTY Local уже создан.

## Сделано

- Отдельный форк/каталог, btty/main, origin/upstream и baseline 2174aebd2a17663f7617c6e84d481e81a67130d0 сохранены. Приложение upstream и lockfile не менялись.
- Docker Desktop настроен на 4 CPU/6 GiB; исходная сборка Node 22.23.4/pnpm 10.6.1 выполнена в linux/amd64 без изменения Node/pnpm Mac.
- Compose btty-dev: app, PostgreSQL, Redis, Temporal, Temporal PostgreSQL, Elasticsearch и маленький loopback gateway. Все 7 healthy; постоянные named volumes.
- Регистрация/вход/SUPERADMIN/workspace, upload/read PNG, создание/изменение DRAFT, чтение данных редактора, calendar API, отклонение неверного API-ключа проверены. Down без -v / up сохранили прежние ID, текст и checksum; 11 повторных verify проверок прошли.
- Все прежние 29 Docker image references, контейнер/том Tuzemun сохранены. Реальные каналы не подключались, публикации не вызывались. WordPress/Make/DNS/VPS не менялись.

## Ресурсы и ограничения

Свободно около 63 GiB; установившиеся контейнеры около 1,97 GiB RAM, 11–17% одного CPU core за три коротких замера. VM целиком имеет бюджет 6 GiB и накладные расходы; macOS pressure normal, swap около 5,4 GiB занят. Это не нагрузочная приёмка. Сборку и работающий стек параллельно не запускать.

Визуальный UI/телефон, реальные площадки и backup restore ещё не проверены. Сеть app/worker закрыта; единственный LOCAL TEST - cannot publish — фиктивный Telegram Integration с недействительным токеном. Согласование и импорт Бэтти пока не реализованы; обычный ключ Postiz не давать Make для рабочего процесса.

Команды, версии, конфиги, volumes, проблемы и результаты: [FIRST_LOCAL_RUN.md](docs/btty/FIRST_LOCAL_RUN.md), [LOCAL_DEVELOPMENT.md](docs/btty/LOCAL_DEVELOPMENT.md). Приватные протоколы `.local/reports/first-local-run/` не входят в Git/GitHub.

## Следующее действие

Владельцу открыть приложение на Mac и войти. После этого подтвердить следующий этап. Разработка функций Бэтти, реальные соцсети/публикации, туннель/публичный доступ и production сейчас не разрешены.
