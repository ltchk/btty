# Диск Бэтти: измерения и рекомендации

14.12.2026. Исторический read-only аудит C и рекомендации ниже сохранены. На D владелец утвердил постоянные40 GiB normal /25 GiB emergency /60 GiB cold-large; актуальная реализация — LOCAL_DEVELOPMENT.md и run-monitored.py. Это отменяет прежний pending-статус рекомендации40/25, но не разрешает очистку. Ничего не удалялось: ни пользовательские файлы, ни образы, ни volumes, ни резервные копии. Docker4 CPU/6 GiB неизменен. Исключение C55 было разовым и завершено.

## Что занимает место

Измерения `infra/local/disk-audit.py` сохранены приватно в `.local/reports/stage-c`. GiB=2^30 bytes, MiB=2^20. Docker в своих таблицах GB использует десятичные единицы. Время снимка — disk-inventory.json; это состояние до финального handoff, не непрерывный profiler.

| Область | Измерение | Граница измерения |
| --- | ---: | --- |
| Рабочий каталог btty | 44,75 MiB | `du -sk`, включая .git/.local; Docker находится снаружи |
| .git | около15 MiB | входит в44,75, не прибавлять повторно |
| Все7 локальных backup-каталогов | 1,97 MiB | входит в рабочий каталог; app dump/uploads/private media/manifest, ключи отдельно |
| Docker images, весь Desktop | 23,15 GB ≈21,56 GiB |35 images, включая другие проекты; это не объём одной Бэтти |
| Build cache, весь builder | 23,28 GB ≈21,68 GiB |156 записей; shared≈17,93 GiB, private≈3,75 GiB |
| Docker volumes, весь Desktop | 417,3 MB ≈0,39 GiB |19 volumes, включая rehearsal/restore и другие проекты |
| Docker.raw, фактически выделенные блоки | около41,00 GiB | общая VM всех проектов, по st_blocks/du |
| Docker.raw, логический maximum | 465,63 GiB | sparse capacity; не фактически занятое место |
| Свободно на host в снимке | 60,25 GiB | весь APFS volume, зависит также от macOS/других приложений |

Размеры images/cache/raw **не складываются**. `SHARED SIZE` — общие слои, `UNIQUE SIZE` — уникальные слои образа; виртуальный SIZE включает оба. Это определение подтверждено [Docker system df](https://docs.docker.com/reference/cli/docker/system/df/). Build-cache shared records часто удерживаются image: их удаление само по себе освобождает только metadata, не все указанные bytes; см. [Docker buildx du](https://docs.docker.com/reference/cli/docker/buildx/du/). Поэтому reclaimable всего builder не является обещанием такого же прироста свободного места Mac.

Docker использует `io.containerd.snapshotter.v1`. У inspect.Size и df -v здесь разные значения: для C inspect сообщает2,26 GB, df -v —9,14 GB. Для бюджета используем явные virtual/shared/unique поля df -v и фактически выделенные блоки raw, не выдаём inspect.Size за полную стоимость runtime. Переключение image store не предлагается как очистка: Docker сохраняет неактивный store на диске, лишь скрывая его объекты ([официальное описание](https://docs.docker.com/desktop/features/containerd/)).

## Образы Бэтти

| Образ | Virtual, GiB | Shared, GiB | Unique, GiB | Назначение |
| --- | ---: | ---: | ---: | --- |
| editorial-c |8,51|7,02|1,49| текущие app/gateway |
| editorial-b |8,51|7,02|1,49| эталон принятого B/восстановления pre-C |
| editorial-a |8,36|7,02|1,34| прежний этап, текущих контейнеров нет |
| v2.26.4 |7,02|7,02| менее0,001| зависимостная база текущей source build |

Общую базу учитываем один раз: четыре app images дают оценочно11,34 GiB объединённых распакованных слоёв, а не32,4 GiB суммы virtual размеров. Пять infrastructure images из текущего compose — PostgreSQL17, PostgreSQL16 для Temporal, Redis7.2, Temporal1.28.1 и Elasticsearch7.17.27 — ещё около2,82 GiB virtual. Это приблизительно14,2 GiB логических слоёв относящихся к Бэтти образов, **не точный физический размер Бэтти внутри raw**: compressed content, shared builder state, metadata и свободные блоки VM считаются иначе.

В работающем C image: `/app/node_modules` около3,94 GiB, frontend `.next` около0,76 GiB, backend/orchestrator dist вместе около31 MiB, `/root/.cache` около200 MiB. Это выявляет направления будущего runtime-image redesign; содержимое не удалялось. Часть зависимостей требуется provider/worker/media/Prisma и не может быть исключена без проверки.

## Динамика A/B/C

| Измеренная фаза | Free до, GiB | Free после, GiB | Разница | Источник |
| --- | ---: | ---: | ---: | --- |
| Успешная сборка A |62,93|61,02|−1,91| stage-a/build-result.json |
| Успешная сборка B |63,36|61,30|−2,06| stage-b/build-result.json |
| Успешная сборка C |62,93|60,01|−2,92| stage-c/build-result.json |

Минимумы samples успешных build: A61,02, B61,30, C60,014 GiB. После C отдельный preflight дал59,87, затем59,52 GiB — поэтому без разрешения новый запуск был блокирован. При возобновлении C было59,51 GiB; позднее без ручной очистки наблюдалось61,28, затем60,25. Это **свободное место всего Mac**, не точное изменение размера Бэтти. Причины всех фоновых колебаний не установлены; не приписываем их выдуманной очистке.

Первый cold bootstrap исторически изменил host free с91,77 до≈63,0 GiB, то есть примерно28,8 GiB за pull, несколько попыток builds и изменения системных данных. Это совокупность фаз, не доказанный пик одной сборки; исходные факты — FIRST_LOCAL_RUN.md. Точный чистый повторный install пока не выполнен. Backup-каталоги сейчас малы и не объясняют гигабайты расхода; основное направление — Docker layers/cache, не docs/source.

## Что можно оптимизировать после отдельного согласования

1. **Точечный аудит BTTY cache.** Private builder cache всего Desktop≈3,75 GiB — верхняя граница потенциального резерва, не гарантированно всё принадлежит Бэтти. Сначала составить allowlist ID/parent/description/created/last-used, исключить другие проекты и активные leases. Не выполнять общий system/builder prune. Удаление cache ухудшает скорость/стоимость повторной сборки; exact reclaim сначала подтвердить после каждой согласованной операции.
2. **Прежний editorial-a.** Его unique≈1,34 GiB — кандидат только после приёмки C и отдельного разрешения. Если слои удерживаются builder cache, удаление одного тега не даст всей этой экономии. B сохранить как эталон вместе с pre-C backup; запуск B поверх C DB не считается проверенным rollback. `v2.26.4` не удалять: он нужен текущему Dockerfile и работе при недоступном registry.
3. **Более компактный runtime image.** Отдельно спроектировать multi-stage build с переносом нужных production artifacts и исключением ненужных build caches/toolchain ([подход Docker](https://docs.docker.com/build/building/multi-stage/)). До замены проверить Prisma CLI/engines и migration gate, Next assets, Temporal/SDK/media binaries и полный safety/regression suite. Размер экономии не доказан, сейчас Dockerfile не менялся.
4. **Изолировать будущий BTTY builder/cache budget.** Это упростит атрибуцию и дальнейшую retention policy, но первоначально создаст дополнительные объекты/место и требует отдельного решения. Глобальный GC Desktop не перенастраивался.
5. **Backups и restore volumes оставить.** Экономия от нынешних копий меньше2 MiB. Сначала off-Mac encrypted copy + проверка restore, потом отдельная retention policy. Тестовые БД/volumes можно рассматривать только по явной allowlist после приёмки; сейчас всё сохранено.
6. **Планировать реальное медиа.** C snapshot один раз на org/hash, без копии на каждую публикацию, но исходный Postiz файл и immutable snapshot существуют отдельно. Версии, новые source files и архивы увеличивают объём. Сохранять историю важнее очистки. Будущие large imports требуют предварительного расчёта bytes/reserve и отдельного лимита; массового импорта на C не было.

Не удалять/не truncatе/не перемещать работающий Docker.raw вручную. Не уменьшать Disk image size slider ради места: официальная [Docker Mac FAQ](https://docs.docker.com/desktop/troubleshoot-and-support/faqs/macfaqs/) предупреждает, что уменьшение maximum удаляет текущий disk image и его containers/images. Логические465,63 GiB — не повод выполнять такой сброс.

## Порог40 GiB и аварийный25 GiB

**Для обычной работы и проверенных сборок на существующей зависимостной базе40/25 выглядит разумной будущей политикой; как единый безусловный порог для любых операций пока не рекомендован.** Разница15 GiB значительно больше наблюдавшегося изменения free≈1,9–2,9 GiB при успешных A/B/C builds. Это инженерная оценка по локальным наблюдениям, не гарантия Docker/macOS и не универсальный стандарт.

Предлагаемое разделение для отдельного решения владельца: normal start≥40 GiB, emergency stop≤25 GiB для bounded runtime/tests/warm builds; ≥60 GiB сохранить перед cold install/крупным pull/пересборкой зависимостей, off-Mac restore и большими media/import операциями, либо предварительно доказать иной бюджет. Учитывать host free, запас под swap, размер входящих файлов, один тяжёлый контур за раз, resource samples и остановку при critical pressure. Не менять40/25 без предварительного бюджета входящих bytes: один только таймер мониторинга не предотвращает быстрый большой импорт.

До универсального снижения: clean-install rehearsal после восстановления нормального доступа к registry, измеренный cold peak, проверенный off-Mac backup/restore и утверждённая retention policy. Сейчас постоянный minimum60 и прежний default emergency25 сохранены; только разовое разрешённое завершение C использует55/55. Решение о40/25 остаётся за владельцем, никаких очисток/перенастроек по этой рекомендации не выполнено.
