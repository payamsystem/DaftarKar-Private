<?php

declare(strict_types=1);

namespace DaftarKar\Auth;

use RuntimeException;

final class AccountMailer
{
    private const TIMEOUT_SECONDS = 15;

    public static function send(string $to, string $subject, string $body): void
    {
        $from = getenv('MAIL_FROM');
        $fromName = getenv('MAIL_FROM_NAME') ?: 'DaftarKar';
        if (!is_string($from) || filter_var($from, FILTER_VALIDATE_EMAIL) === false
            || filter_var($to, FILTER_VALIDATE_EMAIL) === false
            || strpbrk($fromName . $subject, chr(10) . chr(13)) !== false) {
            throw new RuntimeException('mail_configuration_error');
        }

        $host = getenv('SMTP_HOST');
        if (is_string($host) && trim($host) !== '') {
            self::sendSmtp($host, $to, $from, $fromName, $subject, $body);
            return;
        }

        $headers = [
            'From: ' . self::encodeHeader($fromName) . ' <' . $from . '>',
            'MIME-Version: 1.0',
            'Content-Type: text/plain; charset=UTF-8',
            'X-Mailer: DaftarKar',
        ];
        if (!mail($to, self::encodeHeader($subject), self::normalizeBody($body), implode(chr(13) . chr(10), $headers), '-f' . $from)) {
            throw new RuntimeException('mail_delivery_failed');
        }
    }

    private static function sendSmtp(string $host, string $to, string $from, string $fromName, string $subject, string $body): void
    {
        $portValue = getenv('SMTP_PORT');
        if ($portValue !== false && $portValue !== '' && preg_match('/^\\d{1,5}$/D', $portValue) !== 1) {
            throw new RuntimeException('mail_configuration_error');
        }
        $port = $portValue === false || $portValue === '' ? 587 : (int) $portValue;
        $encryption = strtolower((string) (getenv('SMTP_ENCRYPTION') ?: 'tls'));
        $username = getenv('SMTP_USERNAME');
        $password = getenv('SMTP_PASSWORD');
        if (preg_match('/^[a-z0-9.-]+$/iD', $host) !== 1 || $port < 1 || $port > 65535
            || !in_array($encryption, ['tls', 'ssl'], true)
            || !is_string($username) || $username === ''
            || !is_string($password) || $password === ''
            || strpbrk($username . $password, chr(10) . chr(13)) !== false) {
            throw new RuntimeException('mail_configuration_error');
        }

        $target = ($encryption === 'ssl' ? 'ssl://' : '') . $host . ':' . $port;
        $context = stream_context_create(['ssl' => [
            'verify_peer' => true,
            'verify_peer_name' => true,
            'peer_name' => $host,
            'SNI_enabled' => true,
        ]]);
        $socket = @stream_socket_client($target, $errorCode, $errorMessage, self::TIMEOUT_SECONDS, STREAM_CLIENT_CONNECT, $context);
        if (!is_resource($socket)) {
            throw new RuntimeException('mail_transport_unavailable');
        }
        stream_set_timeout($socket, self::TIMEOUT_SECONDS);
        try {
            self::expect($socket, [220]);
            self::command($socket, 'EHLO daftarkar.local', [250]);
            if ($encryption === 'tls') {
                self::command($socket, 'STARTTLS', [220]);
                $crypto = @stream_socket_enable_crypto($socket, true, STREAM_CRYPTO_METHOD_TLS_CLIENT);
                if ($crypto !== true) {
                    throw new RuntimeException('mail_tls_failed');
                }
                self::command($socket, 'EHLO daftarkar.local', [250]);
            }
            self::command($socket, 'AUTH LOGIN', [334]);
            self::command($socket, base64_encode($username), [334]);
            self::command($socket, base64_encode($password), [235]);
            self::command($socket, 'MAIL FROM:<' . $from . '>', [250]);
            self::command($socket, 'RCPT TO:<' . $to . '>', [250, 251]);
            self::command($socket, 'DATA', [354]);

            $messageIdHost = preg_replace('/[^a-z0-9.-]/i', '', substr(strrchr($from, '@') ?: 'localhost', 1)) ?: 'localhost';
            $headers = [
                'Date: ' . gmdate('D, d M Y H:i:s') . ' +0000',
                'Message-ID: <' . bin2hex(random_bytes(16)) . '@' . $messageIdHost . '>',
                'From: ' . self::encodeHeader($fromName) . ' <' . $from . '>',
                'To: <' . $to . '>',
                'Subject: ' . self::encodeHeader($subject),
                'MIME-Version: 1.0',
                'Content-Type: text/plain; charset=UTF-8',
                'Content-Transfer-Encoding: base64',
                'X-Mailer: DaftarKar',
            ];
            $encodedBody = chunk_split(base64_encode(self::normalizeBody($body)), 76, "\r\n");
            $payload = implode("\r\n", $headers) . "\r\n\r\n" . $encodedBody . ".";
            self::write($socket, $payload . "\r\n");
            self::expect($socket, [250]);
            self::command($socket, 'QUIT', [221]);
        } finally {
            fclose($socket);
        }
    }

    /** @param resource $socket */
    private static function command($socket, string $command, array $expected): string
    {
        self::write($socket, $command . "\r\n");
        return self::expect($socket, $expected);
    }

    /** @param resource $socket */
    private static function write($socket, string $data): void
    {
        $length = strlen($data);
        $written = 0;
        while ($written < $length) {
            $count = fwrite($socket, substr($data, $written));
            if ($count === false || $count === 0) {
                throw new RuntimeException('mail_transport_write_failed');
            }
            $written += $count;
        }
    }

    /** @param resource $socket */
    private static function expect($socket, array $expected): string
    {
        $response = '';
        do {
            $line = fgets($socket, 2048);
            if ($line === false) {
                $meta = stream_get_meta_data($socket);
                throw new RuntimeException(!empty($meta['timed_out']) ? 'mail_transport_timeout' : 'mail_transport_read_failed');
            }
            $response .= $line;
            if (strlen($response) > 16384) {
                throw new RuntimeException('mail_transport_response_invalid');
            }
        } while (strlen($line) >= 4 && $line[3] === '-');

        if (!preg_match('/^(\d{3})[ -]/', $response, $match) || !in_array((int) $match[1], $expected, true)) {
            throw new RuntimeException('mail_delivery_rejected');
        }
        return $response;
    }

    private static function encodeHeader(string $value): string
    {
        return preg_match('/[^\x20-\x7E]/', $value) ? '=?UTF-8?B?' . base64_encode($value) . '?=' : $value;
    }

    private static function normalizeBody(string $body): string
    {
        return str_replace(["\r\n", "\r"], "\n", $body);
    }

    private static function dotStuff(string $body): string
    {
        return preg_replace('/^\./m', '..', $body) ?? $body;
    }
}
