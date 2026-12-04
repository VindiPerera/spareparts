<?php

define('ROOT', str_replace('\\', '/', dirname(__DIR__)));
define('WEB_PORT', 8800);
define('DB_PORT', 3317);
define('DB_SERVICE', 'SparePartsDB');
define('WEB_SERVICE', 'SparePartsWeb');
define('FIREWALL_RULE', 'Spare Parts System');

function win(string $path): string
{
    return str_replace('/', '\\', $path);
}

function say(string $text): void
{
    echo $text.PHP_EOL;
}

function fail(string $text): void
{
    say('');
    say('ERROR: '.$text);
    exit(1);
}

function run(string $command, bool $mustSucceed = true): int
{
    passthru($command, $code);
    if ($mustSucceed && $code !== 0) {
        fail("Command failed ($code): $command");
    }

    return $code;
}

function envValue(string $key): string
{
    $env = file_get_contents(ROOT.'/app/.env');

    return preg_match('/^'.$key.'=(.*)$/m', $env, $m) ? trim($m[1], " \r\"") : '';
}

/** Writes a temporary client option file, so passwords never appear on a command line. */
function clientFile(string $user, string $password): string
{
    $file = ROOT.'/backups/.client-'.bin2hex(random_bytes(6)).'.cnf';
    file_put_contents($file, "[client]\nhost=127.0.0.1\nport=".DB_PORT."\nuser=$user\npassword=\"$password\"\n");
    register_shutdown_function(fn () => @unlink($file));

    return $file;
}

function mysqlTool(string $tool, string $cnf, string $arguments): string
{
    return win(ROOT."/runtime/mysql/bin/$tool.exe").' --defaults-extra-file="'.win($cnf).'" '.$arguments;
}

function artisan(string $arguments): void
{
    run(win(ROOT.'/runtime/php/php.exe').' -c "'.win(ROOT.'/conf/php.ini').'" "'.win(ROOT.'/app/artisan').'" '.$arguments);
}

function portOpen(int $port): bool
{
    $socket = @fsockopen('127.0.0.1', $port, $errno, $error, 1);
    if (! $socket) {
        return false;
    }
    fclose($socket);

    return true;
}

function serviceExists(string $name): bool
{
    exec("sc query $name >nul 2>&1", $out, $code);

    return $code === 0;
}
