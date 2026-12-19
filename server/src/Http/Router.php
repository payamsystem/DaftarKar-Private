<?php

declare(strict_types=1);

namespace DaftarKar\Http;

final class Router
{
    /** @var array<string, callable(): Response> */
    private array $routes = [];

    /** @param callable(): Response $handler */
    public function get(string $path, callable $handler): void
    {
        $this->routes['GET ' . $this->normalizePath($path)] = $handler;
    }

    /** @param callable(): Response $handler */
    public function post(string $path, callable $handler): void
    {
        $this->routes['POST ' . $this->normalizePath($path)] = $handler;
    }

    /** @param callable(): Response $handler */
    public function delete(string $path, callable $handler): void
    {
        $this->routes['DELETE ' . $this->normalizePath($path)] = $handler;
    }

    /** @return callable(): Response|null */
    public function resolve(string $method, string $path): ?callable
    {
        return $this->routes[strtoupper($method) . ' ' . $this->normalizePath($path)] ?? null;
    }

    private function normalizePath(string $path): string
    {
        $normalized = '/' . trim($path, '/');
        return $normalized === '//' ? '/' : $normalized;
    }
}
