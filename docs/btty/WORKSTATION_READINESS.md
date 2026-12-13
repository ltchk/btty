# Готовность MacBook

Текущий источник состояния: [PROJECT_STATUS.md](../../PROJECT_STATUS.md). Дисковый расчёт: [DISK_BUDGET.md](DISK_BUDGET.md).

На 13.12.2026 свободно около 52.81 GiB. Порог 60 GiB не достигнут; запуск, dependencies install и Postiz images pull не выполнялись.

88 согласованных записей BuildKit удалены, все защищённые Docker-ресурсы сохранены; Docker.raw вернул место автоматически. Основной комплект Resolve удалён штатным сценарием частично, проектная библиотека проверена. Root-компоненты требуют admin rights. Graphisoft оставлен по выбору владельца после admin blocker. Кэши IDE/package managers/updaters очищены; пользовательские профили/история/Chrome/расширения и среды браузерной автоматизации сохранены.

Docker Desktop остановлен. Фактическая диагностика Engine: linux/amd64, 16 vCPU/около 7,75 GiB RAM; целевой профиль 4 CPU/6 GiB не применялся.

Подробный частный отчёт: .local/reports/cleanup-stage3-20261213/REPORT.md. Далее ждать подтверждения владельца; не использовать исторический список 19 image candidates как разрешение на удаление образов.
