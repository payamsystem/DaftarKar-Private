<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

use RuntimeException;

final class AccountMailer
{
    public static function send(string $to, string $subject, string $body): void
    {
        $from = getenv('MAIL_FROM');
        $fromName = getenv('MAIL_FROM_NAME') ?: 'DaftarKar';
        if (!is_string($from) || filter_var($from, FILTER_VALIDATE_EMAIL) === false
            || strpbrk($fromName, chr(10) . chr(13)) !== false) {
            throw new RuntimeException('mail_configuration_error');
        }
        $headers = [
            'From: ' . $fromName . ' <' . $from . '>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'X-Mailer: DaftarKar',
        ];
        if (!mail($to, $subject, $body, implode(chr(13) . chr(10), $headers), '-f' . $from)) {
            throw new RuntimeException('mail_delivery_failed');
        }
    }
}
