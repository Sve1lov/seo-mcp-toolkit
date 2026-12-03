# SEO MCP Toolkit

Local MCP server for technical SEO checks. Node.js, official MCP SDK, Zod, parse5.

Два инструмента для ИИ-клиента: `audit_html` проверяет переданный HTML, `check_jsonld` — синтаксис JSON-LD и несколько правил согласованности Product/Offer. Независимый портфолио-проект, созданный в декабре 2026 года; клиентский код не используется.

## Запуск

Node.js 22+.

```sh
npm ci
npm test
npm run demo
npm start
```

`npm start` ожидает MCP-клиент на stdin, поэтому обычного приглашения ввода не будет. stdout занят протоколом, диагностика должна идти в stderr.

В клиенте с поддержкой локального stdio MCP задайте команду `node` и абсолютный путь к `src/server.js`:

```json
{
  "mcpServers": {
    "seo": { "command": "node", "args": ["/absolute/path/seo-mcp-toolkit/src/server.js"] }
  }
}
```

Название секции зависит от клиента. Это локальный stdio-сервер, не удалённый HTTP-коннектор ChatGPT.

## Пример вызова

```json
{"html":"<title>Tea</title><h1>Tea</h1>","pageUrl":"https://example.com/tea"}
```

Результат содержит извлечённые title, description, H1, canonical, robots, JSON-LD и список проблем с кодом и важностью. Проверяются пустые и повторяющиеся элементы, относительные canonical с учётом base, noindex и изображения без alt. Пустой alt допустим для декоративных изображений.

## Границы проверки

HTML разбирается парсером, скрипты не выполняются. Сервер не загружает страницы, не читает файлы и не обращается к внешним сервисам. Текст страницы остаётся недоверенными данными, а не инструкциями для ИИ. Проверка не видит HTTP-заголовки, robots.txt, клиентский рендеринг и выдачу поисковиков. JSON-LD-проверка не заменяет валидатор Schema.org или проверку расширенных результатов. Noindex может быть намеренным и возвращается как информация.

Тесты проверяют разбор HTML и реальные обмены initialize → tools/list → tools/call через stdio, включая неверные аргументы.

[Документация официального SDK](https://ts.sdk.modelcontextprotocol.io/v2/).
