<?php

/* First-time installation. Safe to run again: data and settings are kept. */

require __DIR__.'/common.php';

foreach (['conf', 'logs', 'data/tmp', 'backups', 'app/public/uploads', 'app/bootstrap/cache',
    'app/storage/logs', 'app/storage/app/public', 'app/storage/framework/cache/data',
    'app/storage/framework/sessions', 'app/storage/framework/views'] as $dir) {
    is_dir(ROOT."/$dir") || mkdir(ROOT."/$dir", 0777, true);
}

$values = ['{ROOT}' => ROOT, '{WEB_PORT}' => WEB_PORT, '{DB_PORT}' => DB_PORT];

say('[1/7] Writing server settings');
foreach (['httpd.conf', 'php.ini', 'my.ini'] as $name) {
    file_put_contents(ROOT."/conf/$name", strtr(file_get_contents(ROOT."/templates/$name"), $values));
}

if (! is_file(ROOT.'/app/.env')) {
    file_put_contents(ROOT.'/app/.env', strtr(file_get_contents(ROOT.'/templates/env'), $values + [
        '{APP_KEY}' => 'base64:'.base64_encode(random_bytes(32)),
        '{DB_PASSWORD}' => bin2hex(random_bytes(16)),
    ]));
}

$rootFile = ROOT.'/conf/db-root.txt';
is_file($rootFile) || file_put_contents($rootFile, bin2hex(random_bytes(16)));
$rootPassword = trim(file_get_contents($rootFile));

say('[2/7] Preparing the database files');
if (! is_dir(ROOT.'/data/db/mysql')) {
    run(win(ROOT.'/runtime/mysql/bin/mysql_install_db.exe').' --datadir="'.win(ROOT.'/data/db').'" --password='.$rootPassword);
}

say('[3/7] Installing Windows services');
if (! serviceExists(DB_SERVICE)) {
    portOpen(DB_PORT) && fail('Port '.DB_PORT.' is already used by another program.');
    run(win(ROOT.'/runtime/mysql/bin/mysqld.exe').' --install '.DB_SERVICE.' --defaults-file="'.win(ROOT.'/conf/my.ini').'"');
}
if (! serviceExists(WEB_SERVICE)) {
    portOpen(WEB_PORT) && fail('Port '.WEB_PORT.' is already used by another program.');
    run(win(ROOT.'/runtime/apache/bin/httpd.exe').' -k install -n '.WEB_SERVICE.' -f "'.win(ROOT.'/conf/httpd.conf').'"');
}

// Start with Windows, restart after a crash, and let the desktop user start them without a password prompt.
$permissions = 'D:(A;;CCLCSWRPWPDTLOCRRC;;;SY)(A;;CCDCLCSWRPWPDTLOCRSDRCWDWO;;;BA)(A;;CCLCSWRPWPLOCRRC;;;IU)(A;;CCLCSWLOCRRC;;;SU)';
foreach ([DB_SERVICE, WEB_SERVICE] as $service) {
    run("sc config $service start= auto >nul");
    run("sc failure $service reset= 86400 actions= restart/5000/restart/10000/restart/30000 >nul");
    run("sc sdset $service $permissions >nul");
}

// Two-way sync with the website every 5 minutes. Does nothing without internet or a saved key.
$syncCommand = '"'.win(ROOT.'/runtime/php/php.exe').'" -c "'.win(ROOT.'/conf/php.ini').'" "'.win(ROOT.'/app/artisan').'" sync:online';
run('schtasks /create /tn SparePartsSync /sc minute /mo 5 /ru SYSTEM /f /tr "'.str_replace('"', '\\"', $syncCommand).'" >nul', false);

say('[4/7] Starting the database');
run('net start '.DB_SERVICE, false);
for ($i = 0; ! portOpen(DB_PORT); $i++) {
    $i < 90 || fail('The database did not start. See logs\\mariadb-error.log');
    sleep(1);
}

say('[5/7] Creating the database and its user');
$password = envValue('DB_PASSWORD');
$sql = 'CREATE DATABASE IF NOT EXISTS tyre_workshop CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;';
foreach (['localhost', '127.0.0.1'] as $host) {
    $sql .= "CREATE USER IF NOT EXISTS 'sparepos'@'$host' IDENTIFIED BY '$password';";
    $sql .= "ALTER USER 'sparepos'@'$host' IDENTIFIED BY '$password';";
    $sql .= "GRANT ALL PRIVILEGES ON tyre_workshop.* TO 'sparepos'@'$host';";
}
$sqlFile = ROOT.'/data/tmp/setup.sql';
file_put_contents($sqlFile, $sql);
run(mysqlTool('mysql', clientFile('root', $rootPassword), '< "'.win($sqlFile).'"'));
unlink($sqlFile);

say('[6/7] Preparing the application');
artisan('config:clear');
artisan('migrate --force');
if (! is_file(ROOT.'/data/seeded')) {
    artisan('db:seed --force');
    touch(ROOT.'/data/seeded');
}
artisan('config:cache');
artisan('route:cache');
artisan('view:cache');

say('[7/7] Starting the web server');
run('net stop '.WEB_SERVICE.' >nul 2>&1', false);
run('net start '.WEB_SERVICE, false);
for ($i = 0; ! portOpen(WEB_PORT); $i++) {
    $i < 60 || fail('The web server did not start. See logs\\apache-error.log and the Windows Event Viewer.');
    sleep(1);
}

// Let phones on the same network reach the web server. The database stays on this computer only.
$rule = 'netsh advfirewall firewall';
run($rule.' delete rule name="'.FIREWALL_RULE.'" >nul 2>&1', false);
$added = run($rule.' add rule name="'.FIREWALL_RULE.'" dir=in action=allow protocol=TCP localport='.WEB_PORT.' remoteip=localsubnet profile=any >nul', false);
$added === 0 || say('WARNING: Windows Firewall was not changed. Phones may not be able to connect.');

say('');
say('Installation finished.');
