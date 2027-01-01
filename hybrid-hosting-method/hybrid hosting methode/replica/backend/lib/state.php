<?php
declare(strict_types=1);

/**
 * File-backed session state for the panel replica.
 * One JSON file per sid under data/sessions/, guarded with flock.
 */

/** panel number => slug (stepMap.panelToSlug from the poll shell) */
const PANEL_PANEL_TO_SLUG = [
    0  => 's00',
    1  => 's01',
    20 => 's11',
    16 => 's02',
    10 => 's03',
    15 => 's04',
    21 => 's05',
    18 => 's10',
    14 => 's06',
    17 => 's07',
    19 => 's08',
    22 => 's09',
    23 => 's12',
];

/** slug => panel number (stepMap.slugToPanel, the inverse) */
const PANEL_SLUG_TO_PANEL = [
    's00' => 0,
    's01' => 1,
    's02' => 16,
    's03' => 10,
    's04' => 15,
    's05' => 21,
    's06' => 14,
    's07' => 17,
    's08' => 19,
    's09' => 22,
    's10' => 18,
    's11' => 20,
    's12' => 23,
];

const PANEL_SID_PATTERN = '/^[A-Za-z0-9_-]{4,128}$/';

function panel_data_dir(): string
{
    $dir = __DIR__ . '/../data/sessions';
    if (!is_dir($dir) && !@mkdir($dir, 0775, true) && !is_dir($dir)) {
        throw new RuntimeException('cannot create session dir: ' . $dir);
    }
    return $dir;
}

function panel_sid_valid(string $sid): bool
{
    return (bool) preg_match(PANEL_SID_PATTERN, $sid);
}

function panel_new_sid(): string
{
    return bin2hex(random_bytes(16));
}

/** Resolve sid: explicit param (GET/POST/JSON body) first, then panel_sid cookie. */
function panel_resolve_sid(?string $fromRequest): string
{
    if ($fromRequest !== null && $fromRequest !== '' && panel_sid_valid($fromRequest)) {
        return $fromRequest;
    }
    $cookie = $_COOKIE['panel_sid'] ?? '';
    if ($cookie !== '' && panel_sid_valid($cookie)) {
        return $cookie;
    }
    return panel_new_sid();
}

function panel_session_file(string $sid): string
{
    if (!panel_sid_valid($sid)) {
        throw new InvalidArgumentException('bad sid');
    }
    return panel_data_dir() . '/' . $sid . '.json';
}

function panel_default_state(string $sid): array
{
    return [
        'sid'             => $sid,
        'step'            => 0,       // panel number
        'slug'            => 's00',
        'admin_nav_slug'  => 's00',
        'panel_tick'      => 0,
        'admin_seq'       => 0,
        'awaiting_admin'  => false,
        'step_ery'        => false,
        'created_at'      => time(),
        'last_seen'       => time(),
        'events'          => [],
    ];
}

/**
 * Read-modify-write a session file under an exclusive lock.
 * $mutator receives the state array and returns the mutated array.
 */
function panel_with_state(string $sid, callable $mutator): array
{
    $file = panel_session_file($sid);
    $fh = @fopen($file, 'c+');
    if ($fh === false) {
        throw new RuntimeException('cannot open session file: ' . $file);
    }

    try {
        if (!flock($fh, LOCK_EX)) {
            throw new RuntimeException('cannot lock session file: ' . $file);
        }

        rewind($fh);
        $raw = stream_get_contents($fh);
        $state = null;
        if (is_string($raw) && $raw !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $state = $decoded;
            }
        }
        if ($state === null) {
            $state = panel_default_state($sid);
        }

        $state['sid'] = $sid;
        $state = $mutator($state);
        $state['last_seen'] = time();

        // keep the known shape even if a mutator dropped keys
        $defaults = panel_default_state($sid);
        foreach ($defaults as $k => $v) {
            if (!array_key_exists($k, $state)) {
                $state[$k] = $v;
            }
        }

        $encoded = json_encode($state, JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        if ($encoded === false) {
            throw new RuntimeException('cannot encode session state');
        }

        ftruncate($fh, 0);
        rewind($fh);
        fwrite($fh, $encoded);
        fflush($fh);

        return $state;
    } finally {
        @flock($fh, LOCK_UN);
        @fclose($fh);
    }
}

/** Panel-number or slug -> slug, or null when unknown. */
function panel_normalize_slug(string|int $step): ?string
{
    if (is_int($step) || ctype_digit((string) $step)) {
        $n = (int) $step;
        return PANEL_PANEL_TO_SLUG[$n] ?? null;
    }
    $step = strtolower((string) $step);
    return isset(PANEL_SLUG_TO_PANEL[$step]) ? $step : null;
}

/** Cookie path for panel_sid: directory of the front controller ("/" at web root). */
function panel_cookie_path(): string
{
    $script = $_SERVER['SCRIPT_NAME'] ?? '/';
    $dir = str_replace('\\', '/', dirname($script));
    if ($dir === '/' || $dir === '.' || $dir === '') {
        return '/';
    }
    return rtrim($dir, '/');
}

/** Parse a JSON request body, falling back to $_POST (FormData uploads). */
function panel_request_body(): array
{
    $raw = file_get_contents('php://input');
    if (is_string($raw) && $raw !== '') {
        $decoded = json_decode($raw, true);
        if (is_array($decoded)) {
            return $decoded;
        }
    }
    return is_array($_POST) ? $_POST : [];
}
