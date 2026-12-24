<?php
// Fixture rows for the app e2e suite. Run inside the members_api e2e container:
//   docker compose -p members-api-e2e -f <members_api>/docker-compose.e2e.yml exec -T api php < e2e/fixtures/seed.php
// Idempotent: removes its own id ranges first. Ranges: users/accounts 9601-9619,
// races 9701-9749, payments 9801-9849 (disjoint from the members_api suite's 9001-9499).

if (PHP_SAPI !== "cli") {
    http_response_code(404);
    exit;
}

const PASSWORD = "app-e2e-pass";

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

try {
    $db = new mysqli(getenv("E2E_DB_HOST") ?: "db", getenv("E2E_DB_USER") ?: "root", getenv("E2E_DB_PASSWORD") ?: "e2e-root", getenv("E2E_DB_NAME") ?: "members_test");
    $db->set_charset("utf8mb4");

    function q(string $sql, ...$params) {
        global $db;
        return $db->execute_query($sql, $params);
    }

    // same schema guard as members_api tests/e2e/run.php (the legacy club's lgc_xmailinfo keeps the old shape)
    q("ALTER TABLE tst_xmailinfo ADD COLUMN IF NOT EXISTS typ0 INT UNSIGNED NOT NULL DEFAULT 63, ADD COLUMN IF NOT EXISTS push_defaults TINYINT(1) UNSIGNED NOT NULL DEFAULT 0");

    // legacy club models members >= 3.4.1.646 (has notify_type); the API e2e init creates lgc_xmailinfo before adding that column to tst_xmailinfo
    q("ALTER TABLE lgc_xmailinfo ADD COLUMN IF NOT EXISTS notify_type TINYINT(1) UNSIGNED NOT NULL DEFAULT 1");

    $cars = $db->query("SHOW TABLES LIKE 'tst_race_cars'")->fetch_assoc() !== null;
    if ($cars) {
        q("DELETE p FROM tst_race_car_people p JOIN tst_race_cars c ON c.id = p.id_car WHERE c.id_zavod BETWEEN 9701 AND 9749");
        q("DELETE FROM tst_race_cars WHERE id_zavod BETWEEN 9701 AND 9749");
    }
    q("DELETE FROM tst_zavxus WHERE id_zavod BETWEEN 9701 AND 9749 OR id_user BETWEEN 9601 AND 9619");
    q("DELETE FROM lgc_zavxus WHERE id_zavod BETWEEN 9701 AND 9749 OR id_user BETWEEN 9601 AND 9619");
    q("DELETE FROM tst_zavod WHERE id BETWEEN 9701 AND 9749");
    q("DELETE FROM lgc_zavod WHERE id BETWEEN 9701 AND 9749");
    q("DELETE FROM tst_claim WHERE payment_id BETWEEN 9801 AND 9849 OR user_id BETWEEN 9601 AND 9619");
    q("DELETE FROM tst_finance WHERE id BETWEEN 9801 AND 9849 OR id_users_user BETWEEN 9601 AND 9619");
    q("DELETE FROM tst_xmailinfo WHERE id_user BETWEEN 9601 AND 9619");
    q("DELETE FROM lgc_xmailinfo WHERE id_user BETWEEN 9601 AND 9619");
    q("DELETE FROM tokens WHERE user_id BETWEEN 9601 AND 9619");
    q("DELETE FROM tst_accounts WHERE id BETWEEN 9601 AND 9619");
    q("DELETE FROM tst_users WHERE id BETWEEN 9601 AND 9619");

    // id => [login, policy_mng, policy_fin]
    $users = [
        9601 => ["app_member", 0, 0],
        9602 => ["app_manager", 4, 0],
        9603 => ["app_fin", 0, 1],
        9604 => [null, 0, 0],
    ];

    foreach ($users as $id => [$login, $mng, $fin]) {
        $name = $login ?? "app_user$id";
        // the member's postal code is stored the way people write it ("602 00"), as in real club data
        $fields = [
            "id" => $id, "prijmeni" => $name, "jmeno" => "App", "mesto" => "", "psc" => $id === 9601 ? "602 00" : "", "rc" => "",
            "sort_name" => $name, "chief_id" => 0, "chief_pay" => null, "email" => "$name@e2e.local",
        ];
        $columns = implode(", ", array_map(fn($c) => "`$c`", array_keys($fields)));
        q("INSERT INTO tst_users ($columns) VALUES (" . implode(", ", array_fill(0, count($fields), "?")) . ")", ...array_values($fields));

        if ($login !== null) {
            q("INSERT INTO tst_accounts (id, id_users, login, heslo, policy_mng, policy_regs, policy_fin, policy_adm) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                $id, $id, $login, password_hash(md5(PASSWORD), PASSWORD_DEFAULT), $mng, 0, $fin, 0);
        }
    }

    // --- races (tst_zavod: exact deadlines; lgc_zavod: legacy, deadlines are local midnights) ---
    $tz = new DateTimeZone("Europe/Prague");
    $at = fn(string $value): int => (new DateTimeImmutable($value, $tz))->getTimestamp();
    $now = time();
    $races = [
        // id => [key, typ0, cancelled, exact deadline, legacy deadline]
        9701 => ["open", "Z", 0, $now + 3 * 86400, $at("today +5 days")],
        9702 => ["expired", "Z", 0, $now - 3600, $at("today -2 days")],
        9703 => ["cancelled", "Z", 1, $now + 3 * 86400, $at("today +5 days")],
        9704 => ["training", "T", 0, $now + 3 * 86400, $at("today +5 days")],
        9705 => ["camp", "S", 0, $now + 3 * 86400, $at("today +5 days")],
    ];
    foreach (["tst_zavod" => 3, "lgc_zavod" => 4] as $table => $deadlineIndex) {
        $hasTyp0 = $db->query("SHOW COLUMNS FROM `$table` LIKE 'typ0'")->fetch_assoc() !== null;
        foreach ($races as $id => $race) {
            $fields = [
                "id" => $id, "nazev" => "App E2E {$race[0]}", "typ" => "ob", "kategorie" => "H21;D21", "poznamka" => "",
                "vedouci" => 0, "poslano" => 0, "modify_flag" => 0, "oddil" => "E2E",
                "prihlasky" => 1, "transport" => 0, "ubytovani" => 0, "cancelled" => $race[2],
                "datum" => $at("today +10 days"), "prihlasky1" => $race[$deadlineIndex],
            ];
            if ($hasTyp0) $fields["typ0"] = $race[1];
            $columns = implode(", ", array_map(fn($c) => "`$c`", array_keys($fields)));
            q("INSERT INTO `$table` ($columns) VALUES (" . implode(", ", array_fill(0, count($fields), "?")) . ")", ...array_values($fields));
        }
    }
    foreach (["tst_zavxus", "lgc_zavxus"] as $table) {
        q("INSERT INTO `$table` (id_zavod, id_user, kat, termin, transport, ubytovani) VALUES (9704, 9601, 'H21', 1, 0, 0)");
    }

    // --- payments (tst_finance; editor app_fin, race 9701) ---
    // id => [user, amount, note]
    $payments = [
        9801 => [9601, -100, "App E2E note a"],
        9802 => [9601, -200, "App E2E note b"],
        9803 => [9601, 300, "App E2E note"],
        9804 => [9604, -50, "App E2E note other"],
    ];
    foreach ($payments as $id => [$user, $amount, $note]) {
        $fields = ["id" => $id, "id_users_editor" => 9603, "id_users_user" => $user, "id_zavod" => 9701, "amount" => $amount, "date" => date("Y-m-d"), "note" => $note];
        $columns = implode(", ", array_map(fn($c) => "`$c`", array_keys($fields)));
        q("INSERT INTO tst_finance ($columns) VALUES (" . implode(", ", array_fill(0, count($fields), "?")) . ")", ...array_values($fields));
    }

    echo "app e2e seed: " . count($users) . " users, " . count(array_filter($users, fn($u) => $u[0] !== null)) . " accounts\n";
} catch (Throwable $e) {
    fwrite(STDERR, "app e2e seed failed: " . $e->getMessage() . "\n");
    exit(1);
}
