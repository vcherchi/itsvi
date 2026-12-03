<?php
/*
  The download page. Stripe sends buyers here after payment with ?session_id=cs_...
  This file asks Stripe whether that session was paid, emails the buyer their link
  once, then lists their files. Adding &file=name.pdf streams one of those files
  from the private folder.

  Setup, one level above the public site folder:
    private/shop/config.php   the Stripe key, webhook secret and sender address
    private/shop/shop.php     the catalogue, Stripe lookup and order email
    private/shop/files/       holds the paid PDFs

  Each Stripe payment link carries metadata "sku", which matches SHOP_ORDERS in shop.php.
*/
declare(strict_types=1);

$private = dirname(__DIR__, 2) . '/private/shop';
$config  = require $private . '/config.php';
require $private . '/shop.php';

function page(string $title, string $body): void
{
    $safeTitle = htmlspecialchars($title, ENT_QUOTES);
    echo <<<HTML
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <meta name="robots" content="noindex">
      <title>{$safeTitle}: the item shop</title>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&amp;family=Press+Start+2P&amp;family=VT323&amp;display=swap">
      <link rel="stylesheet" href="../style.css">
      <link rel="stylesheet" href="shop.css">
      <script src="../readable.js" defer></script>
    </head>
    <body>
      <main id="main">
        <section id="thanks" aria-labelledby="thanksTitle">
          {$body}
          <p><a href="./">Back to the shop</a></p>
        </section>
      </main>
      <aside id="readable" aria-label="Reading options">
        <input type="checkbox" id="readableToggle" role="switch">
        <label for="readableToggle">Easy read</label>
      </aside>
    </body>
    </html>
    HTML;
}

function sorry(int $status, string $message): void
{
    http_response_code($status);
    page('Download problem', '<h2 id="thanksTitle">Something went wrong</h2><p>' . $message . ' Email <a href="mailto:vi@vitek.digital">vi@vitek.digital</a> and we\'ll sort it out.</p>');
    exit;
}

header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex');
header('Cache-Control: private, no-store');

$sessionId = (string) ($_GET['session_id'] ?? '');
if (!preg_match('/^cs_(live|test)_[A-Za-z0-9]+$/', $sessionId)) {
    sorry(400, 'This download link isn\'t valid.');
}

$session = stripeSession($sessionId, $config);
if ($session === null || !orderIsPaid($session)) {
    sorry(404, 'We couldn\'t find a paid order for this link.');
}

if (time() - (int) $session['created'] > SHOP_LINK_DAYS * 86400) {
    sorry(410, 'This download link has expired.');
}

$items = orderItems($session);
if ($items === null) {
    sorry(404, 'We couldn\'t match this order to its files.');
}

$file = (string) ($_GET['file'] ?? '');
if ($file !== '') {
    if (!in_array($file, array_column($items, 'file'), true)) {
        sorry(404, 'That file isn\'t part of this order.');
    }
    $path = $private . '/files/' . $file;
    if (!is_file($path)) {
        sorry(500, 'That file is missing from the shop.');
    }
    header('Content-Type: application/pdf');
    header('Content-Disposition: attachment; filename="' . $file . '"');
    header('Content-Length: ' . filesize($path));
    readfile($path);
    exit;
}

// The webhook has usually sent this already. If it hasn't, this does.
sendOrderEmail($session, $config);

$links = '';
foreach ($items as $item) {
    $href   = '?session_id=' . rawurlencode($sessionId) . '&amp;file=' . rawurlencode($item['file']);
    $links .= '<li data-buy><a href="' . $href . '">' . htmlspecialchars($item['name'], ENT_QUOTES) . '</a></li>';
}

$days = SHOP_LINK_DAYS;

page('Your downloads', <<<HTML
    <p>Thank you</p>
    <h2 id="thanksTitle">Your downloads</h2>
    <p>This page works for {$days} days, and the same link is on its way to your inbox.</p>
    <ul>{$links}</ul>
    HTML);
