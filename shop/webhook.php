<?php
/*
  Stripe calls this straight after a payment, so the order email still goes out
  if the buyer closes their browser before the download page opens.

  It checks Stripe's signature, then hands the order to sendOrderEmail().
  Answering with an error makes Stripe try again later.
*/
declare(strict_types=1);

$private = dirname(__DIR__, 2) . '/private/shop';
$config  = require $private . '/config.php';
require $private . '/shop.php';

function validSignature(string $payload, string $header, string $secret): bool
{
    if ($secret === '') {
        return false;
    }

    $timestamp = '';
    $signatures = [];
    foreach (explode(',', $header) as $part) {
        [$key, $value] = array_pad(explode('=', trim($part), 2), 2, '');
        if ($key === 't') {
            $timestamp = $value;
        } elseif ($key === 'v1') {
            $signatures[] = $value;
        }
    }

    if (!ctype_digit($timestamp) || abs(time() - (int) $timestamp) > 300) {
        return false;
    }

    $expected = hash_hmac('sha256', $timestamp . '.' . $payload, $secret);
    foreach ($signatures as $signature) {
        if (hash_equals($expected, $signature)) {
            return true;
        }
    }

    return false;
}

$payload = (string) file_get_contents('php://input');
$header  = (string) ($_SERVER['HTTP_STRIPE_SIGNATURE'] ?? '');

if (!validSignature($payload, $header, (string) ($config['webhook_secret'] ?? ''))) {
    http_response_code(400);
    exit;
}

$event = json_decode($payload, true);
$types = ['checkout.session.completed', 'checkout.session.async_payment_succeeded'];

if (in_array($event['type'] ?? '', $types, true)) {
    $session = $event['data']['object'] ?? [];
    if (orderIsPaid($session) && !sendOrderEmail($session, $config)) {
        http_response_code(500);
        exit;
    }
}

http_response_code(200);
