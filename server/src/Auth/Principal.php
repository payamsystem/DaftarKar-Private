<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

final class Principal
{
    public function __construct(
        public readonly string $userId,
        public readonly string $deviceId,
        public readonly string $sessionId,
        public readonly string $accessTokenHash,
    ) {
    }
}
