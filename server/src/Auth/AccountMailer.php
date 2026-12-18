<?php

declare(strict_types=1);

namespace DaftarKar\\Auth;

use RuntimeException;

final class AccountMailer
{
    public static function send(string $to, string $subject, string $body): void
    {
        $from = getenv('MAIL_FROM');
        $fromName = getenv('MAIL_FROM_NAME') ?: 'DaftarKar';
        if (!is_string($from) || filter_var($from, FILTER_VALIDATE_EMAIL) === false
            || preg_match('/[\\r\\n]/', $fromName) === 1) {
            throw new RuntimeException('mail_configuration_error');
        }
        $headers = [
            'From: ' . mb_encode_mimeheader($fromName, 'UTF-8') . ' <' . $from . '>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'X-Mailer: DaftarKar',
        ];
        if (!mail($to, mb_encode_mimeheader($subject, 'UTF-8'), $body, implode("\\r\\n", $headers), '-f' . $from)) {
            throw new RuntimeException('mail_delivery_failed');
        }
    }
}
