-- FemSense AI — MySQL Database & Least-Privilege User Initialization Script
-- Compatible with MySQL 8.0+ / 8.4 LTS (InnoDB + UTF8MB4)
--
-- IMPORTANT SECURITY INSTRUCTIONS:
-- 1. Replace the placeholder passwords below before running in MySQL Workbench or CLI.
-- 2. Do NOT use the MySQL 'root' account as the application runtime account.
-- 3. Store the chosen passwords only in backend/.env (never commit .env to Git).
-- 4. Test databases are isolated so pytest never touches development or production data.

CREATE DATABASE IF NOT EXISTS `femsense_health`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS `femsense_welfare`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS `femsense_health_test`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

CREATE DATABASE IF NOT EXISTS `femsense_welfare_test`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Least-privilege runtime account for Database A (femsense_health)
CREATE USER IF NOT EXISTS 'femsense_health_app'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_HEALTH_STRONG_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP
  ON `femsense_health`.* TO 'femsense_health_app'@'localhost';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP
  ON `femsense_health_test`.* TO 'femsense_health_app'@'localhost';

-- Least-privilege runtime account for Database B (femsense_welfare)
CREATE USER IF NOT EXISTS 'femsense_welfare_app'@'localhost'
  IDENTIFIED BY 'CHANGE_ME_WELFARE_STRONG_PASSWORD';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP
  ON `femsense_welfare`.* TO 'femsense_welfare_app'@'localhost';

GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES, DROP
  ON `femsense_welfare_test`.* TO 'femsense_welfare_app'@'localhost';

FLUSH PRIVILEGES;
