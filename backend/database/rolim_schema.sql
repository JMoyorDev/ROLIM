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
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_users_username (username),
    UNIQUE KEY uq_users_email (email),
    UNIQUE KEY uq_users_student_id (student_id),
    KEY idx_users_role (role)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS equipment (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    qr_id VARCHAR(32) NOT NULL,
    name VARCHAR(150) NOT NULL,
    category ENUM('Sensors', 'Microcontrollers', 'Actuators', 'Power', 'Other') NOT NULL,
    image_path VARCHAR(255) DEFAULT NULL,
    total_qty INT UNSIGNED NOT NULL,
    available_qty INT UNSIGNED NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_equipment_qr_id (qr_id),
    KEY idx_equipment_category (category),
    CONSTRAINT chk_equipment_quantities CHECK (available_qty <= total_qty)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS bookings (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    equipment_id INT UNSIGNED NOT NULL,
    user_id INT UNSIGNED DEFAULT NULL,
    student_name VARCHAR(120) NOT NULL,
    student_id VARCHAR(64) NOT NULL,
    status ENUM('Booked', 'Returned') NOT NULL DEFAULT 'Booked',
    booked_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    returned_at TIMESTAMP NULL DEFAULT NULL,
    PRIMARY KEY (id),
    KEY idx_bookings_equipment_status (equipment_id, status, booked_at),
    KEY idx_bookings_user (user_id),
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
    category ENUM('Sensors', 'Microcontrollers', 'Actuators', 'Power', 'Other') NOT NULL,
    next_number INT UNSIGNED NOT NULL,
    PRIMARY KEY (category)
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
