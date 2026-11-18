USE rolim_db;

CREATE TABLE categories (
    name VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    prefix VARCHAR(2) NOT NULL,
    PRIMARY KEY (name),
    UNIQUE KEY uq_categories_prefix (prefix)
) ENGINE=InnoDB;

INSERT INTO categories (name, prefix) VALUES
    ('Sensors', 'SN'),
    ('Microcontrollers', 'MC'),
    ('Actuators', 'AC'),
    ('Power', 'PW'),
    ('Other', 'OT');

ALTER TABLE equipment
    MODIFY category VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    ADD CONSTRAINT fk_equipment_category
        FOREIGN KEY (category) REFERENCES categories (name)
        ON UPDATE CASCADE
        ON DELETE RESTRICT;

ALTER TABLE qr_counters
    MODIFY category VARCHAR(50) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
    ADD CONSTRAINT fk_qr_counters_category
        FOREIGN KEY (category) REFERENCES categories (name)
        ON UPDATE CASCADE
        ON DELETE RESTRICT;
