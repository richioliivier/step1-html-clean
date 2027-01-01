<?php
declare(strict_types=1);

/**
 * Step fragments served by GET ?step=sXX (s00..s12).
 * Returned as HTML partials for __panelLoadFragment() to inject into #root.
 */

function panel_fragment_meta(string $slug): ?array
{
    $meta = [
        's00' => ['panel' => 0,  'title' => 'Session Bootstrap',    'copy' => 'Establishing panel context and binding the current sid.'],
        's01' => ['panel' => 1,  'title' => 'Credential Intake',    'copy' => 'Submitting the pending form payload for verification.'],
        's02' => ['panel' => 16, 'title' => 'Verification',         'copy' => 'Cross-checking the submitted payload against the session record.'],
        's03' => ['panel' => 10, 'title' => 'Environment Check',    'copy' => 'Probing client capability flags and locale preferences.'],
        's04' => ['panel' => 15, 'title' => 'Preferences',          'copy' => 'Applying stored display and notification preferences.'],
        's05' => ['panel' => 21, 'title' => 'Authorization',        'copy' => 'Waiting on the admin channel to release the next step.'],
        's06' => ['panel' => 14, 'title' => 'Profile',              'copy' => 'Rendering the profile block for the current account.'],
        's07' => ['panel' => 17, 'title' => 'Security',             'copy' => 'Reviewing session hardening options and rotation cadence.'],
        's08' => ['panel' => 19, 'title' => 'Confirmation',         'copy' => 'Final review of changes before they are committed.'],
        's09' => ['panel' => 22, 'title' => 'Handoff',              'copy' => 'Handing the session back to the admin navigation flow.'],
        's10' => ['panel' => 18, 'title' => 'Review',               'copy' => 'Summarizing the events recorded during this session.'],
        's11' => ['panel' => 20, 'title' => 'Completion',           'copy' => 'Step sequence complete; panel is idle and polling.'],
        's12' => ['panel' => 23, 'title' => 'Admin Console',        'copy' => 'Admin navigation target for pushed sequence updates.'],
    ];

    return $meta[$slug] ?? null;
}

function panel_fragment_html(string $slug): ?string
{
    $m = panel_fragment_meta($slug);
    if ($m === null) {
        return null;
    }

    $idx    = substr($slug, 1);
    $panel  = (int) $m['panel'];
    $title  = htmlspecialchars($m['title'], ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    $copy   = htmlspecialchars($m['copy'], ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');

    return <<<HTML
<section class="step-fragment" data-slug="{$slug}" data-step="{$panel}" data-idx="{$idx}">
  <div class="step-frame">
    <div class="step-badge">STEP {$idx}</div>
    <h2 class="step-title">{$title}</h2>
    <p class="step-copy">{$copy}</p>
    <div class="step-slot" id="slot-{$slug}" data-loaded="1"></div>
  </div>
</section>
HTML;
}
