<?php

declare(strict_types=1);

namespace DaftarKar\Http;

final class Response
{
    /** @param array<string, mixed> $payload */
    public static function json(int $status, array $payload): self
    {
        return new self($status, json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR));
    }

    public function __construct(
        public readonly int $status,
        public readonly string $body,
    ) {
    }

    public function send(): never
    {
        http_response_code($this->status);
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        header('X-Content-Type-Options: nosniff');
        echo $this->body;
        exit;
    }
}
