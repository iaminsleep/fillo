# Fillo

[English](README.md) | Русский

[![Проверки](https://github.com/iaminsleep/fillo/actions/workflows/check.yml/badge.svg)](https://github.com/iaminsleep/fillo/actions/workflows/check.yml)

Создавайте шаблоны и заполняйте PDF. Документы остаются в браузере.

[Локальный запуск](#локальный-запуск) · [Документация](#документация)

![Заполненный бланк в редакторе Fillo](docs/editor.webp)

## Локальный запуск

Нужен Node.js 24, 22.13+ или 20.19+.

```bash
npm ci
npm run build
npm start
```

Откройте [localhost:3333](http://localhost:3333) и нажмите **Открыть пример**.
Для следующих запусков достаточно `npm start`. Для диктовки выполните `npm run speech-model`.

Для Docker выполните `docker compose up -d --build` и откройте тот же адрес.

## Документация

- [Развёртывание и устранение неполадок](docs/usage.md)
- [SDK](src/sdk/README.md)
- [Разработка](CONTRIBUTING.md) и [тесты](TESTING.md)
- [Как сообщить об уязвимости](SECURITY.md)
- [Лицензии сторонних компонентов](THIRD_PARTY_NOTICES.md)

[Лицензия MIT](LICENSE)
