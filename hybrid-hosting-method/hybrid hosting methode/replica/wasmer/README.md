# Wasmer Edge kit - PHP 8.3 app

## Layout
- `app.yaml` - Edge app manifest (kind `wasmer.io/App.v0`, `scaling.mode: single_concurrency` for sync PHP, region `fr-roub1`, instaboot warmup on `/`, volume `data` at `/data`).
- `wasmer.toml` - package manifest; depends on the Wasmer PHP runtime `php/php`; command `php/php:php` with PHP dev server args; `PHPRC=/config/` points at `config/php.ini`.
- `index.php` - entry point (PHP version banner).
- `config/php.ini` - production PHP settings (opcache tuning, upload limits).

## CLI
```bash
wasmer login
wasmer deploy
wasmer run .
wasmer app info <app>
wasmer app volume list
```

## URLs
Live app URL: `https://php-app.zcode.wasmer.app` (falls back to `https://<app>.wasmer.app` if free). Versioned version URLs are shown by `wasmer app info` and the dashboard.
Custom domains: Dashboard > app > Domains > Add domain; DNS records are provided per domain (apex + www pair).

## State caveats
Edge app instances are stateless and ephemeral: PHP sessions (files, $_SESSION) do not persist. Use the `data` volume at `/data` for durable state (single region `fr-roub1` only, read-write-many, backups every 24h).
