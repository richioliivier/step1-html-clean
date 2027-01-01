<?php
declare(strict_types=1);

/**
 * Single front controller for the pal-2 panel replica.
 *
 * Routes:
 *   GET  ?action=check            -> JSON state {ok, step, slug, admin_nav_slug,
 *                                    panel_tick, admin_seq, awaiting_admin, step_ery}
 *   POST ?action=heartbeat        -> JSON {sid} (FormData: sid, step[, wait, ery])
 *   POST ?action=devtools_detect  -> JSON {ok} (records event, bumps admin_seq)
 *   POST ?action=extension_detect -> JSON {ok} (records event, bumps admin_seq)
 *   GET  ?step=tips               -> decoy "Daily Insight" page
 *   GET  ?step=sXX                -> step fragment (s00..s12)
 *   GET  (anything else)          -> boot HTML shell
 *
 * State lives in data/sessions/<sid>.json (see lib/state.php).
 */

require_once __DIR__ . '/lib/state.php';
require_once __DIR__ . '/templates/fragments.php';

/** Emit the shared response headers (X-Powered-By comes from PHP itself). */
function panel_emit_headers(bool $json): void
{
    if ($json) {
        header('Content-Type: application/json; charset=utf-8');
    } else {
        header('Content-Type: text/html; charset=utf-8');
    }

    header('cdn-cache-control: no-store');
    header('cloudflare-cdn-cache-control: no-store');
    header('Cache-Control: no-cache, no-store, must-revalidate');
    header('Pragma: no-cache');
    header('Expires: 0');

    header('x-robots-tag: noindex, nofollow, noarchive, nosnippet');
    header('referrer-policy: no-referrer');

    header(
        'Set-Cookie: panel_locale=en-EN; expires=' .
        gmdate('D, d M Y H:i:s', time() + 2592000) .
        ' GMT; Max-Age=2592000; path=/; secure; SameSite=Lax',
        false
    );
}

function panel_emit_json(array $payload, int $status = 200): void
{
    http_response_code($status);
    panel_emit_headers(true);
    echo json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
    exit;
}

function panel_emit_html(string $html, int $status = 200): void
{
    http_response_code($status);
    panel_emit_headers(false);
    echo $html;
    exit;
}

function panel_truthy($value): bool
{
    if (is_bool($value)) {
        return $value;
    }
    $v = strtolower(trim((string) $value));
    return $v !== '' && $v !== '0' && $v !== 'false' && $v !== 'off';
}

/** Response payload in the exact check shape. */
function panel_state_payload(array $state): array
{
    return [
        'ok'             => true,
        'step'           => (int) $state['step'],
        'slug'           => (string) $state['slug'],
        'admin_nav_slug' => (string) $state['admin_nav_slug'],
        'panel_tick'     => (int) $state['panel_tick'],
        'admin_seq'      => (int) $state['admin_seq'],
        'awaiting_admin' => (bool) $state['awaiting_admin'],
        'step_ery'       => (bool) $state['step_ery'],
    ];
}

/** Apply an incoming step reference (panel number or slug) to a state array. */
function panel_apply_step(array &$state, $step): bool
{
    $slug = panel_normalize_slug($step);
    if ($slug === null) {
        return false;
    }
    $state['slug'] = $slug;
    $state['step'] = PANEL_SLUG_TO_PANEL[$slug];
    if (!$state['awaiting_admin']) {
        $state['admin_nav_slug'] = $slug;
    }
    return true;
}

// ---------------------------------------------------------------- routing --

$method  = strtoupper((string) ($_SERVER['REQUEST_METHOD'] ?? 'GET'));
$action  = isset($_GET['action']) ? (string) $_GET['action'] : null;
$stepGet = isset($_GET['step']) ? trim((string) $_GET['step']) : null;

try {
    // ---- GET ?action=check -------------------------------------------------
    if ($method === 'GET' && $action === 'check') {
        $sid = panel_resolve_sid(isset($_GET['sid']) ? (string) $_GET['sid'] : null);

        $state = panel_with_state($sid, function (array $s): array {
            if (isset($_GET['ery'])) {
                $s['step_ery'] = panel_truthy($_GET['ery']);
            }
            if (isset($_GET['await'])) {
                $s['awaiting_admin'] = panel_truthy($_GET['await']);
            }
            if (isset($_GET['nav_slug'])) {
                $nav = panel_normalize_slug((string) $_GET['nav_slug']);
                if ($nav !== null) {
                    $s['admin_nav_slug'] = $nav;
                }
            }
            return $s;
        });

        panel_emit_json(panel_state_payload($state));
    }

    // ---- POST ?action=heartbeat -------------------------------------------
    if ($method === 'POST' && $action === 'heartbeat') {
        $body = panel_request_body();
        $sid  = panel_resolve_sid(isset($body['sid']) ? (string) $body['sid'] : null);

        $state = panel_with_state($sid, function (array $s) use ($body): array {
            if (array_key_exists('step', $body)) {
                panel_apply_step($s, $body['step']);
            }
            if (array_key_exists('ery', $body)) {
                $s['step_ery'] = panel_truthy($body['ery']);
            }
            if (array_key_exists('wait', $body) && panel_truthy($body['wait'])) {
                $s['awaiting_admin'] = true;
            }
            if (array_key_exists('awaiting_admin', $body)) {
                $s['awaiting_admin'] = panel_truthy($body['awaiting_admin']);
            }
            $s['panel_tick'] = (int) $s['panel_tick'] + 1;
            return $s;
        });

        setcookie('panel_sid', $sid, [
            'expires'  => time() + 3600,
            'path'     => panel_cookie_path(),
            'httponly' => false,
            'samesite' => 'Lax',
        ]);

        panel_emit_json(['sid' => $sid]);
    }

    // ---- POST ?action=devtools_detect / ?action=extension_detect ----------
    if ($method === 'POST' && ($action === 'devtools_detect' || $action === 'extension_detect')) {
        $body = panel_request_body();
        $sid  = panel_resolve_sid(isset($body['sid']) ? (string) $body['sid'] : null);

        $event = [
            'type'   => $action,
            'reason' => (string) ($body['reason'] ?? ''),
            'hit'    => (string) ($body['hit'] ?? ''),
            'lang'   => (string) ($body['lang'] ?? ''),
            'at'     => date('c'),
        ];

        panel_with_state($sid, function (array $s) use ($event): array {
            $s['events'][] = $event;
            if (count($s['events']) > 50) {
                $s['events'] = array_slice($s['events'], -50);
            }
            // a detection flags the session for admin review and pushes a tick
            $s['admin_seq']     = (int) $s['admin_seq'] + 1;
            $s['panel_tick']    = (int) $s['panel_tick'] + 1;
            $s['awaiting_admin'] = true;
            return $s;
        });

        panel_emit_json(['ok' => true]);
    }

    // ---- GET ?step=tips (decoy page) --------------------------------------
    if ($stepGet === 'tips') {
        panel_emit_html((string) file_get_contents(__DIR__ . '/templates/tips.php'));
    }

    // ---- GET ?step=sXX (fragment) -----------------------------------------
    if ($stepGet !== null && preg_match('/^s\d{2}$/', $stepGet) === 1) {
        $fragment = panel_fragment_html($stepGet);
        if ($fragment !== null) {
            panel_emit_html($fragment);
        }
        panel_emit_json(['ok' => false, 'error' => 'unknown_step'], 404);
    }

    // ---- default: boot shell ----------------------------------------------
    panel_emit_html((string) file_get_contents(__DIR__ . '/templates/boot.php'));
} catch (Throwable $e) {
    panel_emit_json(['ok' => false, 'error' => 'server_error'], 500);
}
