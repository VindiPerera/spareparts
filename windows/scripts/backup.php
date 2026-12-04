<?php

/* Saves the database, uploaded images and settings. "--daily" does nothing if today's backup exists. */

require __DIR__.'/common.php';

$daily = in_array('--daily', $argv, true);
if ($daily && glob(ROOT.'/backups/'.date('Y-m-d').'_*/database.sql')) {
    exit(0);
}

$name = date('Y-m-d_His');
$work = ROOT."/backups/partial-$name";
mkdir("$work/uploads", 0777, true);

$cnf = clientFile(envValue('DB_USERNAME'), envValue('DB_PASSWORD'));
run(mysqlTool('mysqldump', $cnf, '--single-transaction --routines --result-file="'.win("$work/database.sql").'" '.envValue('DB_DATABASE')));

foreach (glob(ROOT.'/app/public/uploads/*') as $file) {
    is_file($file) && copy($file, "$work/uploads/".basename($file));
}
copy(ROOT.'/app/.env', "$work/env.txt");

// Renamed only when complete, so a half-written backup is never mistaken for a good one.
rename($work, ROOT."/backups/$name");

// Keep the newest 30.
$all = glob(ROOT.'/backups/20*', GLOB_ONLYDIR);
rsort($all);
foreach (array_slice($all, 30) as $old) {
    array_map('unlink', array_filter(glob("$old/uploads/*"), 'is_file'));
    array_map('unlink', array_filter(glob("$old/*"), 'is_file'));
    @rmdir("$old/uploads");
    @rmdir($old);
}

say('Backup saved in '.win(ROOT."/backups/$name"));
