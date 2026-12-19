<?php

declare(strict_types=1);

use DaftarKar\Http\Response;
use DaftarKar\Http\Router;

require_once __DIR__ . '/../src/Http/Response.php';
require_once __DIR__ . '/../src/Http/Router.php';

$checks = 0;

function check(bool $condition, string $message): void
{
    global $checks;
    $checks++;
    if (!$condition) {
        fwrite(STDERR, "FAIL: {$message}\n");
        exit(1);
    }
}

$router = new Router();
$router->get('/api/v1/health', static fn (): Response => Response::json(200, ['status' => 'ok']));
$router->delete('/api/v1/sync/snapshot', static fn (): Response => Response::json(200, ['closed' => true]));

check($router->resolve('GET', '/api/v1/health') !== null, 'registered GET route resolves');
check($router->resolve('get', 'api/v1/health') !== null, 'method and path normalization is stable');
check($router->resolve('POST', '/api/v1/health') === null, 'unsupported method does not resolve');
check($router->resolve('DELETE', '/api/v1/sync/snapshot') !== null, 'registered DELETE route resolves');
check($router->resolve('GET', '/api/v1/missing') === null, 'unknown route does not resolve');

$response = Response::json(200, ['message' => 'آماده', 'status' => 'ok']);
$decoded = json_decode($response->body, true, 512, JSON_THROW_ON_ERROR);
check($response->status === 200, 'response status is retained');
check($decoded === ['message' => 'آماده', 'status' => 'ok'], 'JSON response preserves Persian text');

fwrite(STDOUT, "PASS: {$checks} backend foundation checks\n");
