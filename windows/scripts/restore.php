<?php

/* Replaces the current data with a backup folder. */

require __DIR__.'/common.php';

$folder = rtrim(str_replace('\\', '/', trim($argv[1] ?? '', '" ')), '/');
is_file("$folder/database.sql") || fail('That folder has no database.sql file.');

echo 'All current data will be replaced by this backup. Type YES to continue: ';
trim((string) fgets(STDIN)) === 'YES' || fail('Cancelled. Nothing was changed.');

say('Saving the current data first...');
run('"'.PHP_BINARY.'" -c "'.win(ROOT.'/conf/php.ini').'" "'.win(__DIR__.'/backup.php').'"');

run('net stop '.WEB_SERVICE, false);
$root = clientFile('root', trim(file_get_contents(ROOT.'/conf/db-root.txt')));
$database = envValue('DB_DATABASE');
run(mysqlTool('mysql', $root, "-e \"DROP DATABASE IF EXISTS $database; CREATE DATABASE $database CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;\""));
run(mysqlTool('mysql', $root, $database.' < "'.win("$folder/database.sql").'"'));

foreach (glob("$folder/uploads/*") as $file) {
    copy($file, ROOT.'/app/public/uploads/'.basename($file));
}

artisan('migrate --force');
run('net start '.WEB_SERVICE, false);
say('Restore finished.');
