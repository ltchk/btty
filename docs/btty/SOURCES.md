# Источники и границы проверки

Проверено 13.12.2026. Ссылки на код закреплены за коммитом; сайты документации изменяются независимо. Во всех документах «готово» относится только к исследованию, пока нет явно указанного испытания.

## Контрольные точки

- [Postiz main](https://github.com/gitroomhq/postiz-app/commit/3319799348ea81808d7f9bcc83519ddf5095914c): `3319799348ea81808d7f9bcc83519ddf5095914c`, 13.12.2026 05:20:18 UTC.
- [Релиз v2.26.4](https://github.com/gitroomhq/postiz-app/releases/tag/v2.26.4), опубликован 11.12.2026; commit `2174aebd2a17663f7617c6e84d481e81a67130d0`. В описании помечен как security update.
- [Сравнение release → main](https://github.com/gitroomhq/postiz-app/compare/v2.26.4...3319799348ea81808d7f9bcc83519ddf5095914c): 18 коммитов. Из рассмотренных основных файлов отличаются Telegram, compose и русские переводы; package.json, Prisma-схема, PostsService/Repository, публичный контроллер, VK, WordPress, TikTok, Instagram и изученные activity/workflow в списке отличий отсутствуют. Telegram-изменение main касается распознавания команды подключения.
- [Канонический compose](https://github.com/gitroomhq/postiz-docker-compose/blob/dd4969e5e694cd009619a0d53cff14c21104580b/docker-compose.yaml): commit `dd4969e5e694cd009619a0d53cff14c21104580b`, 30.07.2026. По документации это основной источник self-host compose. Его необходимо повторно сверить перед установкой.
- Нет выбранной и утверждённой production-версии. Предложение: начинать с актуального проверенного security-релиза, а не с плавающего latest.

## Исходный код Postiz

| ID | Источник | Что проверено |
| --- | --- | --- |
| P01 | [package.json](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/package.json) | Объявленные версии стека, scripts и AGPL |
| P02 | [LICENSE](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/LICENSE) | AGPL, изменение и распространение, разделы 5 и 13 |
| P03 | [Prisma schema](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/database/prisma/schema.prisma) | Organization, Customer, Integration, Post, Media, State, Role |
| P04 | [CreatePostDto](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/dtos/posts/create.post.dto.ts) | draft/schedule/now/update, идентификаторы и вложенные данные |
| P05 | [Публичный контроллер](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/apps/backend/src/public-api/routes/v1/public.integrations.controller.ts) | /public/v1; upload, posts, status, settings, attachments |
| P06 | [PostsService](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/database/prisma/posts/posts.service.ts) | mapTypeToPost:503; startWorkflow:1042; createPost:1224; status:1518 |
| P07 | [PostsRepository](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/database/prisma/posts/posts.repository.ts) | createOrUpdatePost:887; upsert по value.id; group/batchId |
| P08 | [PublicAuthMiddleware](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/apps/backend/src/services/auth/public.auth.middleware.ts) | Ключ организации/OAuth, отсутствие import-only scopes |
| P09 | [PostActivity](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/apps/orchestrator/src/activities/post.activity.ts) | postSocial, postSocialPending, finalizePost, postComment, webhooks |
| P10 | [Workflow v1.1.2](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/apps/orchestrator/src/workflows/post-workflows/post.workflow.v1.1.2.ts) | Ожидание даты, отправка и неопределённые результаты |
| P11 | [IntegrationManager](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/integrations/integration.manager.ts) | Реальный список зарегистрированных провайдеров |
| P12 | [Telegram](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/integrations/social/telegram.provider.ts) | Bot API, polling, медиа, лимит редактора |
| P13 | [VK](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/integrations/social/vk.provider.ts) | VK ID, wall.post, фото/видео, отсутствие выбора сообщества в post |
| P14 | [WordPress](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/integrations/social/wordpress.provider.ts) | Application Passwords, статьи, обложка, обычные вложения игнорируются |
| P15 | [TikTok](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/integrations/social/tiktok.provider.ts) | DIRECT_POST/UPLOAD, FILE_UPLOAD для видео, фото через URL |
| P16 | [Instagram](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/integrations/social/instagram.provider.ts), [standalone](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/integrations/social/instagram.standalone.provider.ts) | Варианты авторизации, media containers, публикация |
| P17 | [EncryptionService](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/services/encryption.service.ts), [LocalProvider](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/encryption/local.provider.ts) | Шифрование token/refreshToken и незашифрованный вариант по умолчанию |
| P18 | [Upload validation](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/upload/custom.upload.validation.ts), [stream engine](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/nestjs-libraries/src/upload/multer.stream.engine.ts) | MIME, 10 MiB фото, 1 GiB MP4, потоковые лимиты |
| P19 | [Nginx](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/var/docker/nginx.conf), [.env.example](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/.env.example), [compose](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/docker-compose.yaml) | /api, переменные и состав инфраструктуры |
| P20 | [Внутренний PostsController](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/apps/backend/src/api/routes/posts.controller.ts) | Создание/изменение из UI и перенос даты |
| P21 | [Русский словарь](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/libraries/react-shared-libraries/src/translation/locales/ru/translation.json) | Локализация уже существует; полнота UI не проверена |

## Официальная документация

| ID | Ссылка | Предмет |
| --- | --- | --- |
| D01 | [System requirements](https://docs.postiz.com/self-host/installation/system-requirements) | Нижняя граница ресурсов и рекомендуемый сервер |
| D02 | [Архитектура](https://docs.postiz.com/self-host/architecture), [Docker Compose](https://docs.postiz.com/self-host/installation/docker-compose) | Frontend/backend/orchestrator, Temporal |
| D03 | [Public API](https://docs.postiz.com/public-api/introduction), [Create](https://docs.postiz.com/public-api/posts/create), [Status](https://docs.postiz.com/public-api/posts/change-status), [Upload](https://docs.postiz.com/public-api/uploads/upload-file) | Контракты API |
| D04 | [Configuration](https://docs.postiz.com/self-host/configuration/reference), [Self-host overview](https://docs.postiz.com/self-host/installation/overview) | Параметры, независимое размещение |
| D05 | [Telegram в Postiz](https://docs.postiz.com/self-host/providers/telegram), [WordPress settings](https://docs.postiz.com/public-api/providers/wordpress), [VK settings](https://docs.postiz.com/public-api/providers/vk) | Настройка коннекторов |
| D06 | [TikTok в Postiz](https://docs.postiz.com/self-host/providers/tiktok), [Instagram в Postiz](https://docs.postiz.com/self-host/providers/instagram) | Требования к приложениям |
| T01 | [Telegram Bot API](https://core.telegram.org/bots/api) | Методы, длина, фото/видео, лимиты |
| W01 | [WordPress Posts](https://developer.wordpress.org/rest-api/reference/posts/), [Media](https://developer.wordpress.org/rest-api/reference/media/), [Authentication](https://developer.wordpress.org/rest-api/using-the-rest-api/authentication/) | REST, медиа и Application Passwords |
| V01 | [Официальная VK API schema](https://github.com/VKCOM/vk-api-schema/blob/master/wall/methods.json) | wall.post: user/community, owner_id, from_group; полученная схема версии 5.199 |
| K01 | [TikTok Direct Post](https://developers.tiktok.com/docs/en/content-posting-api-get-started), [Guidelines](https://developers.tiktok.com/docs/en/content-sharing-guidelines), [Upload](https://developers.tiktok.com/docs/en/content-posting-api-get-started-upload-content) | Аудит, ограничения внутреннего использования, ручное завершение |
| I01 | [Instagram Content Publishing](https://developers.facebook.com/documentation/instagram-platform/content-publishing) | Professional account, public media, scopes, 100 API-публикаций за 24 часа |
| M01 | [MAX: платформа](https://dev.max.ru/docs), [Создание бота](https://dev.max.ru/docs/chatbots/bots-create/create/) | Резидентство, верификация и модерация |
| M02 | [MAX: отправка](https://dev.max.ru/docs-api/methods/POST/messages), [Бот в канале](https://dev.max.ru/docs-api/use-cases/bot-in-chats-and-channels) | Текст, медиа, права, ограничения |
| O01 | [OK: mediatopic.post](https://apiok.ru/dev/methods/rest/mediatopic/mediatopic.post), [Права](https://apiok.ru/ext/oauth/permissions), [Лимиты](https://apiok.ru/dev/limits) | Публикация, разрешения и FLOOD_BLOCKED |
| G01 | [Drive: download/export](https://developers.google.com/workspace/drive/api/guides/manage-downloads), [Scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth) | Бинарные файлы, Google Docs, права |
| A01 | [Make HTTP](https://apps.make.com/http) | JSON, multipart, HTTPS, Credentials |

## Что не удалось подтвердить

- Страницы `dev.vk.com/ru/method/wall.post` и `video.save` недоступны для веб-инструмента. Вместо них прочитана официальная VKCOM schema. Она не доказывает актуальную выдачу scopes новым приложениям VK ID.
- Справка `https://dzen.ru/help` и проверенная ссылка на RSS недоступны. Публичный официальный API создания материалов Дзена не подтверждён. Не утверждаем, что его точно не существует. RSS не включён в архитектуру до проверки условий для конкретного канала.
- Страница Postiz token-encryption не открылась; выводы о шифровании основаны на P17 и .env.example.
- Сайт arbokultura.ru не открылся веб-инструментом. Сведения о бизнесе приняты из задания, аудит действующего сайта не выполнялся.
- Тарифы API, региональные ограничения, регистрация и модерация конкретных приложений не испытаны. Нельзя обещать доступность из РФ либо нулевую стоимость только по наличию документации.

## Подключённые источники и выполненные операции

Прочитан список сценариев Make в подключённой организации. Обнаружен активный сценарий сценарий подготовки кейсов с Telegram, Data Store, OpenAI, другими ИИ-модулями, Google Drive и Google Docs. Это подтверждает состав приложений, но не порядок ветвей, маппинги или структуру Drive. Blueprint, содержимое файлов, connections и журналы выполнений не читались. Сценарии не запускались и не менялись.

GitHub: только чтение дерева, файлов, release, commit и compare. Git clone, fork, commit, push не выполнялись. Просмотрен полный tree main без усечения и содержимое перечисленных ключевых файлов; это архитектурное исследование, не полный аудит безопасности всех строк проекта.

Локально: проверены рабочая папка, git status, diff stat и наличие родительских AGENTS.md; применимых файлов AGENTS.md не найдено. Изменения этой работы ограничены папкой btty-research. Запуск приложения, сборка, миграции, API-вызовы в соцсети и нагрузочные испытания не выполнялись.

## Дополнение: локальный этап 13.12.2026

- Read-only диагностика Mac: sysctl/uname/system_profiler/sw_vers/df/shutil, vm_stat/memory_pressure/swapusage; версии CLI и установленных Docker.app/Local.app; полный lsof. Из Local sites.json прочитаны только имя, домен и service ports Arbocult, без connections/паролей. Настройки Local не менялись.
- [Upstream dev Compose](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/docker-compose.dev.yaml), [Dockerfile.dev](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/Dockerfile.dev), [frontend package scripts](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/apps/frontend/package.json), [Next config](https://github.com/gitroomhq/postiz-app/blob/3319799348ea81808d7f9bcc83519ddf5095914c/apps/frontend/next.config.js) — изучены дополнительно. Общий dev script включает extension; dev Compose имеет анонимные Temporal volumes и не даёт Redis persistent mount.
- [Docker Mac requirements](https://docs.docker.com/desktop/setup/install/mac-install/), [Resources](https://docs.docker.com/desktop/settings-and-maintenance/settings/), [Project names](https://docs.docker.com/compose/how-tos/project-name/), [Merge](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/), [Volumes](https://docs.docker.com/engine/storage/volumes/), [Image inspection](https://docs.docker.com/reference/cli/docker/buildx/imagetools/inspect/) — официальные правила Docker.
- [Postiz development](https://docs.postiz.com/self-host/installation/development), [Dev tunnel/proxy](https://docs.postiz.com/self-host/reverse-proxies/websockets-and-dev), [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) — возможности и ограничения локального HTTPS.
- [pg_dump](https://www.postgresql.org/docs/17/app-pgdump.html), [pg_restore](https://www.postgresql.org/docs/17/app-pgrestore.html) — логический перенос PostgreSQL.
- Манифесты десяти образов прочитаны напрямую через anonymous GHCR/Docker Hub registry HTTPS с обычной TLS verification системного curl; [IMAGE_MANIFESTS.json](IMAGE_MANIFESTS.json) фиксирует image index digests и проверенные CPU platforms. Слои образов не скачивались. Первичные Docker CLI тайм-ауты и Python CA failure описаны в LOCAL_DEVELOPMENT; они не являются окончательным выводом об отсутствии образов.
- Ресурсные бюджеты/дисковые пороги/схема будущих файлов и migration runbook — инженерный план, а не проведённый benchmark или уже созданные scripts/configs. Серверы, DNS и внешние публикации не затрагивались.

## Очистка и Docker.raw — 13.12.2026

Официальная [Docker Desktop Mac FAQ](https://docs.docker.com/desktop/troubleshoot-and-support/faqs/macfaqs/) проверена для различия логического/занятого размера Docker.raw, read-only docker system df -v и механизма возврата блоков хосту. Команды prune и privileged reclaim helper из справки не исполнялись. Детальная диагностика хоста хранится приватно, не в GitHub.

## Третий этап очистки и уточнение бюджета — 13.12.2026

- [Graphisoft Uninstall Archicad](https://help.graphisoft.com/AC/27/INT/_AC27_Help/003_InstallGuide/003_InstallGuide-8.htm) и [Unattended Uninstall](https://help.graphisoft.com/AC/27/INT/_AC27_Help/004_BIMManager_InstallGuide/004_BIMManager_InstallGuide-5.htm) — штатный путь и сохранение пользовательских файлов/CodeMeter; локальные попытки потребовали admin rights.
- [Docker buildx prune](https://docs.docker.com/reference/cli/docker/buildx/prune/) и [du](https://docs.docker.com/reference/cli/docker/buildx/du/) — точная фильтрация кэша, shared/private и frontend entries; фильтр проверен read-only перед удалением.
- [Postiz System Requirements](https://docs.postiz.com/self-host/installation/system-requirements) перечитаны: floor 20 GB disk / 2 GB RAM для лёгкой установки и рекомендованные 50 GB плюс uploads / 8 GB RAM. Эти значения не являются ресурсами source dev на Mac. Собственный бюджет — DISK_BUDGET.md.

Поведение Resolve подтверждено установленным vendor uninstall.sh, его копия и результаты сохранены приватно. Это локальное наблюдение частичной деинсталляции, не заявка о полном удалении всех Blackmagic-компонентов.

## Редакционное ядро — этап A, 14.12.2026

План утверждён владельцем; текущая реализация ограничена безопасностью и БД. Актуальный отчёт — [STAGE_A.md](STAGE_A.md), согласованные следующие этапы — ../../BACKLOG.md. Объекты, независимые варианты без Integration, импорт и согласования пока не реализованы. На A сервер запрещает внешнюю отправку для всех организаций; API now/schedule возвращает BTTY_PUBLISHING_DISABLED. Реальные подключения, Make, WordPress и production не изменяются. Визуальная проверка исходного календаря/редактора/списка интеграций выполнена владельцем по сообщению в чате; проверка новых экранов не заявляется.

## Актуальный результат B — 14.12.2026

Этап B локально завершён: Case/Master Article/history/source pointers и session API реализованы. Отчёт — [STAGE_B.md](STAGE_B.md), текущий статус — [PROJECT_STATUS.md](../../PROJECT_STATUS.md). Новые frontend экраны — будущий E, derivatives/import/media — C, обязательный Content Sync Agent и разрешённая отправка — D. Guard A сохраняет полный запрет внешней отправки. Сам Agent/OpenAI/реальные каналы/Make/WordPress/DNS/production не подключались. Перед C ждать подтверждения владельца.

Чистая установка зависимостей после восстановления Docker Hub и off-Mac backup/restore обязательны до промышленной эксплуатации; текущие derived source builds и локальные backups этого не доказывают. Разовый ресурсный флаг B имеет floor40; постоянный minimum60 в AGENTS не изменён.


## Локальная доказательная база D —14.12.2026

Accepted C baseline d75047a; delivery implementation782ae13,operators c421404. Источники: libraries/btty/src/delivery,apps/backend/src/btty/delivery.controller.ts,schema.prisma и migration20261214150000_btty_approval_dispatch. Наблюдаемые local build/PG/HTTP/gate/restore/restart/privacy/resource проверки сведены в STAGE_D.md; подробные логи/manifest остаются в приватных .local/reports/stage-d и .local/backups. Документ не обновляет исследование официальных внешних API и не утверждает их проверку реальными вызовами. Все положительные D delivery tests — fake либо USER_CONFIRMATION. Native Postiz guard A и frozen Temporal workflow сохранены.

## Этап E ·14.12.2026

- Подтверждённые локальные исходники frontend Postiz v2.26.4, API B–D и текущий D Prisma schema использованы без повторного исследования внешних интеграций.
- Перед App Router изменениями прочитана документация установленного Next.js16.4.6 в образе: `node_modules/next/dist/docs/01-app/01-getting-started/{03-layouts-and-pages,05-server-and-client-components,10-error-handling}.md`. Эти сведения относятся к фактически установленной версии, не к произвольной latest.
- Tiptap extensions и native media/calendar/theme/role components изучены в существующих dependencies/source. Новых пакетов/lockfile изменений нет. Type/script/compiled/HTTP/browser результаты — STAGE_E.md и исключённые private operator reports.
- Визуальные наблюдения получены через реальное localhost приложение в IAB с обычной локальной сессией. Новая явно разрешённая браузерная проверка не является обходом исторического отказа origin. Снимки — фактические JPEG, не макеты/рендеры.


## J0 — после визуальной приёмки E

J0: live app.postmypost.io (авторизованный исследовательский проект без каналов), DOM/computed styles, official help publications/workflow/text-editor/video-cover/post-history. Полные ссылки, измеренные факты и границы проверки — design/j0/RESEARCH.md. Историческая статья от23.03.2025 не определяет текущие CSS параметры; видео не просмотрено. Закрытые assets в прототипы не переносились.
