# SETUP_MVP: Cloudflare без терминала

**Статус (2026-12-17):** Worker `jobsprache-mvp` уже создан ассистентом через коннектор Cloudflare в аккаунте L (версия 0.1.1, режим `mock`). Адрес: https://jobsprache-mvp.ecooorg.workers.dev (открыть на телефоне; `/api/health` должен вернуть `{"ok":true,"version":"0.1.1","mode":"mock"}`). Существующие Worker'ы аккаунта (Mosaic и др.) не затрагивались. Раздел A ниже нужен только если захотите автодеплой из GitHub при каждом изменении; пока обновления выкладывает ассистент.

Метка: `FOR_NAVIGATOR` (всё делает L в браузере). Секреты в репозиторий не вносятся.
Этот этап не требует платных ключей: приложение работает в режиме `mock`.

## A. Один раз: подключить репозиторий к Cloudflare (около 10 минут)
1. Откройте https://dash.cloudflare.com и войдите в аккаунт (он уже подключён к проекту).
2. Меню слева: **Workers & Pages** → **Create** → **Import a repository** (вкладка «Workers»).
3. Если просит доступ к GitHub: **Connect GitHub** и разрешите доступ к репозиторию `ecooorg/JobSprache` (можно только к нему).
4. Выберите репозиторий `JobSprache`, ветка `main`.
5. Поля сборки:
   - Project/Worker name: `jobsprache-mvp`
   - **Root directory:** `app`
   - Build command: `npm ci`
   - Deploy command: `npx wrangler deploy`
6. Нажмите **Save and Deploy**. Дождитесь зелёной галочки.
7. Адрес появится в карточке Worker: `https://jobsprache-mvp.<ваш-поддомен>.workers.dev`.

## B. Проверка на телефоне
1. Откройте адрес из шага A.7. Должно быть «OK, Version 0.1.1», режим `mock`.
2. Адрес `/api/health` должен показать `{"ok":true,...}`.
3. Если ошибка: Workers & Pages → `jobsprache-mvp` → **Deployments** → открыть лог сборки и прислать текст ошибки.

## C. Дальше (платный этап, позже)
Секреты вводятся только в Cloudflare: Worker → **Settings → Variables and Secrets → Add → Type: Secret**.
Имена: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `APP_PASSPHRASE`. Режим `APP_MODE` меняется с `mock` на `live` только после вашего решения. До этого платные вызовы не выполняются.
Перед первым платным ключом в кабинете OpenAI задайте лимит расходов.

## Автоматические проверки
GitHub Actions (`ci.yml`, job `app-mvp-checks`) на каждый push в `main` запускает проверку типов, тесты, проверку «без камеры» и поиск утечек ключей.
