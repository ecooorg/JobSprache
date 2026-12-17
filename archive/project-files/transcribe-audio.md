# Workflow «Transcribe audio»

Личное тестирование (обучение). Репозиторий приватный, не для раздачи и не для коммерческого использования.

Запуск: Actions → Transcribe audio → Run workflow. Входы: urls (по одной ссылке в строке, прямое аудио или RSS), model (по умолчанию large-v3, на швейцарском диалекте качество низкое), max_minutes (по умолчанию 5), max_episodes (для RSS, по умолчанию 1).

## Лимиты объёма
- max_file_mb: максимум на один скачиваемый файл (по умолчанию 100).
- max_total_mb: максимум на весь запуск (по умолчанию 100).
- Проверка по Content-Length до скачивания и по счётчику байт во время скачивания; при превышении файл не сохраняется.
- Изменить: поля при запуске или значения default в .github/workflows/transcribe-audio.yml.

## Что попадает в git
Только текст: transcripts/run-<id>/transcripts.csv и .md (копия в archive/transcripts/). Аудио хранится 7 дней как artifact запуска, в git не коммитится.

## Готовые presets (сами удаляются после успеха)
- .github/workflows/preset-regionaljournal-gr.yml: RSS Regionaljournal Graubünden, 3 последних выпуска по 5 минут, модель small. Запуск кнопкой Run workflow. После успешной записи текста файл сам удаляется коммитом в main; при ошибке остаётся.
Свои ссылки: общий workflow «Transcribe audio».
