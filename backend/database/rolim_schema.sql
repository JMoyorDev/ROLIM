CREATE DATABASE IF NOT EXISTS rolim_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE rolim_db;

CREATE TABLE IF NOT EXISTS users (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    username VARCHAR(50) DEFAULT NULL,
    email VARCHAR(254) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role ENUM('admin', 'student') NOT NULL,
    full_name VARCHAR(120) DEFAULT NULL,
    student_name VARCHAR(120) DEFAULT NULL,
    student_id VARCHAR(64) DEFAULT NULL,
    department VARCHAR(120) DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_username (username),
    UNIQUE KEY uq_users_email (email),
    UNIQUE KEY uq_users_student_id (student_id),
    KEY idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
    name VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    prefix VARCHAR(2) NOT NULL,
    PRIMARY KEY (name),
    UNIQUE KEY uq_categories_prefix (prefix)
) ENGINE=InnoDB;

INSERT IGNORE INTO categories (name, prefix) VALUES
    ('Sensors', 'SN'),
    ('Microcontrollers', 'MC'),
    ('Actuators', 'AC'),
    ('Power', 'PW'),
    ('Other', 'OT');

CREATE TABLE IF NOT EXISTS equipment (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    qr_id VARCHAR(32) NOT NULL,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    image_path VARCHAR(255) DEFAULT NULL,
    total_qty INT UNSIGNED NOT NULL,
    available_qty INT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_equipment_qr_id (qr_id),
    KEY idx_equipment_category (category),
    CONSTRAINT fk_equipment_category
        FOREIGN KEY (category) REFERENCES categories (name)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT chk_equipment_quantities CHECK (available_qty <= total_qty)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS equipment_units (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    equipment_id INT UNSIGNED NOT NULL,
    qr_id VARCHAR(32) NOT NULL,
    status ENUM('Available', 'Booked', 'Collected') NOT NULL DEFAULT 'Available',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_equipment_units_qr_id (qr_id),
    KEY idx_equipment_units_stock (equipment_id, status, id),
    CONSTRAINT fk_equipment_units_equipment
        FOREIGN KEY (equipment_id) REFERENCES equipment (id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    equipment_id INT UNSIGNED NOT NULL,
    equipment_unit_id INT UNSIGNED DEFAULT NULL,
    user_id INT UNSIGNED DEFAULT NULL,
    student_name VARCHAR(120) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    department VARCHAR(120) DEFAULT NULL,
    status ENUM('Booked', 'Collected', 'Returned') NOT NULL DEFAULT 'Booked',
    booked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    collected_at TIMESTAMP NULL DEFAULT NULL,
    returned_at TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (id),
    KEY idx_bookings_equipment_status (equipment_id, status, booked_at),
    KEY idx_bookings_equipment_unit (equipment_unit_id),
    KEY idx_bookings_user (user_id),
    CONSTRAINT fk_bookings_equipment_unit
        FOREIGN KEY (equipment_unit_id) REFERENCES equipment_units (id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_equipment
        FOREIGN KEY (equipment_id) REFERENCES equipment (id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT,
    CONSTRAINT fk_bookings_user
        FOREIGN KEY (user_id) REFERENCES users (id)
        ON UPDATE CASCADE
        ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS qr_counters (
    category VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    next_number INT UNSIGNED NOT NULL,
    PRIMARY KEY (category),
    CONSTRAINT fk_qr_counters_category
        FOREIGN KEY (category) REFERENCES categories (name)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

INSERT IGNORE INTO qr_counters (category, next_number) VALUES
    ('Sensors', 2),
    ('Microcontrollers', 2),
    ('Actuators', 2),
    ('Power', 2),
    ('Other', 1);

INSERT IGNORE INTO equipment
    (qr_id, name, category, image_path, total_qty, available_qty)
VALUES
    ('SN0001', 'Ultrasonic Distance Sensor', 'Sensors', NULL, 8, 8),
    ('MC0001', 'Arduino Uno', 'Microcontrollers', NULL, 5, 5),
    ('AC0001', 'Servo Motor', 'Actuators', NULL, 6, 6),
    ('PW0001', 'Rechargeable Battery Pack', 'Power', NULL, 4, 4);

INSERT IGNORE INTO equipment_units (equipment_id, qr_id, status)
SELECT id, 'SN0001', 'Available' FROM equipment WHERE qr_id = 'SN0001';
INSERT IGNORE INTO equipment_units (equipment_id, qr_id, status)
SELECT id, CONCAT('SN0001-U', LPAD(unit_number, 4, '0')), 'Available'
FROM equipment
CROSS JOIN (
    SELECT 2 AS unit_number UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL
    SELECT 5 UNION ALL SELECT 6 UNION ALL SELECT 7 UNION ALL SELECT 8
) AS unit_numbers
WHERE qr_id = 'SN0001';

INSERT IGNORE INTO equipment_units (equipment_id, qr_id, status)
SELECT id, 'MC0001', 'Available' FROM equipment WHERE qr_id = 'MC0001';
INSERT IGNORE INTO equipment_units (equipment_id, qr_id, status)
SELECT id, CONCAT('MC0001-U', LPAD(unit_number, 4, '0')), 'Available'
FROM equipment
CROSS JOIN (
    SELECT 2 AS unit_number UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL SELECT 5
) AS unit_numbers
WHERE qr_id = 'MC0001';

INSERT IGNORE INTO equipment_units (equipment_id, qr_id, status)
SELECT id, 'AC0001', 'Available' FROM equipment WHERE qr_id = 'AC0001';
INSERT IGNORE INTO equipment_units (equipment_id, qr_id, status)
SELECT id, CONCAT('AC0001-U', LPAD(unit_number, 4, '0')), 'Available'
FROM equipment
CROSS JOIN (
    SELECT 2 AS unit_number UNION ALL SELECT 3 UNION ALL SELECT 4 UNION ALL
    SELECT 5 UNION ALL SELECT 6
) AS unit_numbers
WHERE qr_id = 'AC0001';

INSERT IGNORE INTO equipment_units (equipment_id, qr_id, status)
SELECT id, 'PW0001', 'Available' FROM equipment WHERE qr_id = 'PW0001';
INSERT IGNORE INTO equipment_units (equipment_id, qr_id, status)
SELECT id, CONCAT('PW0001-U', LPAD(unit_number, 4, '0')), 'Available'
FROM equipment
CROSS JOIN (SELECT 2 AS unit_number UNION ALL SELECT 3 UNION ALL SELECT 4) AS unit_numbers
WHERE qr_id = 'PW0001';
