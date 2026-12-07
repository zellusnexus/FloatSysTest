<?php
/*
 * Dealer-page quote form handler (/dealers/<dealer-slug>/#quote).
 * The lead always goes to Flotation Systems. If the dealer slug matches a dealer in
 * _data/dealers.json with a lead_email, that dealer is copied too. The dealer address
 * is looked up server-side; nothing in the POST can choose where mail is sent.
 */
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header("Location: find-aluminum-boat-dock-dealer/");
    exit;
}
// Honeypot: real visitors never fill this hidden field.
if (!empty($_POST['website_hp'])) {
    header("Location: thankyou.html");
    exit;
}

function field($key, $max = 500) {
    $v = isset($_POST[$key]) ? trim((string) $_POST[$key]) : '';
    $v = str_replace(array("\r", "\n", "%0a", "%0d"), ' ', $v); // no header injection
    return mb_substr($v, 0, $max);
}
function h($v) { return htmlspecialchars($v, ENT_QUOTES, 'UTF-8'); }

$name       = field('name', 120);
$email      = field('email', 200);
$phone      = field('phone', 40);
$lake       = field('lake', 120);
$dock_style = field('dock_style', 80);
$slug       = preg_replace('/[^a-z0-9-]/', '', strtolower(field('dealer_slug', 100)));
$message    = isset($_POST['message']) ? mb_substr(trim((string) $_POST['message']), 0, 3000) : '';

if ($name === '' || $phone === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    header("Location: get-boat-dock-quote/");
    exit;
}

// Look up the dealer server-side.
$dealer = null;
$data = @file_get_contents(__DIR__ . '/_data/dealers.json');
if ($data !== false) {
    $json = json_decode($data, true);
    foreach (($json['dealers'] ?? array()) as $d) {
        if (($d['slug'] ?? '') === $slug) { $dealer = $d; break; }
    }
}
$dealer_name = $dealer ? $dealer['dealer_name'] : 'Unknown dealer (' . $slug . ')';

$to = "info@aluminumboatdocks.com, amber@aluminumboatdocks.com";
$cc = ($dealer && !empty($dealer['lead_email']) && filter_var($dealer['lead_email'], FILTER_VALIDATE_EMAIL)) ? $dealer['lead_email'] : '';

$subject = "Dealer Page Quote Request: " . $dealer_name;
$headers = "MIME-Version: 1.0\n"
         . "From: \"Flotation Systems\" <info@aluminumboatdocks.com>\n"
         . "Reply-To: " . $email . "\n"
         . ($cc ? "Cc: " . $cc . "\n" : "")
         . "Content-type: text/html; charset=utf-8\n";

$body = "Dealer: " . h($dealer_name) . " (" . h($slug) . ")<br>\n"
      . "Name: " . h($name) . "<br>\n"
      . "Email: " . h($email) . "<br>\n"
      . "Phone: " . h($phone) . "<br>\n"
      . "Lake/Waterway: " . h($lake) . "<br>\n"
      . "Dock Style Interest: " . h($dock_style) . "<br>\n"
      . "Details: " . nl2br(h($message)) . "<br>\n"
      . "Page: https://www.aluminumboatdocks.com/dealers/" . h($slug) . "/<br>\n";

mail($to, $subject, $body, $headers);
header("Location: thankyou.html");
