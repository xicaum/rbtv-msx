<?php
/* Vendata relay para Hostinger (PHP + cURL). Repassa só chamadas de lista Xtream para hosts permitidos.
 * Edite $ALLOWED_HOSTS com o host do fornecedor (sem http://, sem caminho). Não grava credenciais em log. */
declare(strict_types=1);
$ALLOWED_HOSTS = ['11tudookb.com'];
$ALLOWED_ACTIONS = ['get_live_categories','get_live_streams','get_vod_categories','get_series_categories'];
$ALLOWED_ORIGIN = 'https://player.vendatasistemas.com.br';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('Access-Control-Allow-Origin: '.$ALLOWED_ORIGIN);
header('Vary: Origin');

function fail(int $code, string $msg): void { http_response_code($code); echo json_encode(['error'=>$msg]); exit; }

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'GET') fail(405, 'method');
$h = strtolower((string)($_GET['h'] ?? ''));
if (!in_array($h, $ALLOWED_HOSTS, true)) fail(403, 'host');
$user = (string)($_GET['username'] ?? ''); $pass = (string)($_GET['password'] ?? '');
if ($user === '' || $pass === '') fail(400, 'credentials');
$action = (string)($_GET['action'] ?? '');
if ($action !== '' && !in_array($action, $ALLOWED_ACTIONS, true)) fail(400, 'action');

$qs = 'username='.rawurlencode($user).'&password='.rawurlencode($pass);
if ($action !== '') $qs .= '&action='.rawurlencode($action);
if (isset($_GET['category_id']) && preg_match('/^[0-9]{1,9}$/', (string)$_GET['category_id'])) $qs .= '&category_id='.$_GET['category_id'];

$ch = curl_init('http://'.$h.'/player_api.php?'.$qs);
curl_setopt_array($ch, [
  CURLOPT_RETURNTRANSFER => true,
  CURLOPT_CONNECTTIMEOUT => 10,
  CURLOPT_TIMEOUT => 15,
  CURLOPT_FOLLOWLOCATION => false,
  CURLOPT_USERAGENT => 'Vendata-Relay/1.0',
  CURLOPT_HTTPHEADER => ['Accept: application/json'],
]);
$body = curl_exec($ch);
$status = (int)curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
curl_close($ch);

if ($body === false) fail(502, 'upstream unreachable');
if ($status !== 200) fail(502, 'upstream HTTP '.$status);
if (strlen($body) > 5 * 1024 * 1024) fail(502, 'too large');
echo $body;
