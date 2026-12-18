<?php

declare(strict_types=1);

use DaftarKar\Database\Connection;
use DaftarKar\Http\Response;
use DaftarKar\Http\Router;

require_once __DIR__ . '/../src/Http/Response.php';
require_once __DIR__ . '/../src/Http/Router.php';
require_once __DIR__ . '/../src/Database/Connection.php';

$router = new Router();

$router->get('/api/v1/health', static function (): Response {
    try {
        Connection::connect();
        return Response::json(200, ['status' => 'ok', 'database' => 'ok']);
    } catch (Throwable) {
        return Response::json(503, ['status' => 'unavailable', 'database' => 'unavailable']);
    }
});

$path = parse_url($_SERVER['REQUEST_URI'] ?? '/', PHP_URL_PATH);
$path = is_string($path) ? $path : '/';
$handler = $router->resolve($_SERVER['REQUEST_METHOD'] ?? 'GET', $path);

if ($handler === null) {
    Response::json(404, ['error' => 'not_found'])->send();
}

$handler()->send();
