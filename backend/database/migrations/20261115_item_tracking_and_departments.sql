USE rolim_db;

ALTER TABLE users
    ADD COLUMN department VARCHAR(120) DEFAULT NULL AFTER student_id;

CREATE TABLE equipment_units (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    equipment_id INT UNSIGNED NOT NULL,
    qr_id VARCHAR(32) NOT NULL,
    status ENUM('Available', 'Booked') NOT NULL DEFAULT 'Available',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_equipment_units_qr_id (qr_id),
    KEY idx_equipment_units_stock (equipment_id, status, id),
    CONSTRAINT fk_equipment_units_equipment
        FOREIGN KEY (equipment_id) REFERENCES equipment (id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT
) ENGINE=InnoDB;

ALTER TABLE bookings
    ADD COLUMN equipment_unit_id INT UNSIGNED DEFAULT NULL AFTER equipment_id,
    ADD COLUMN department VARCHAR(120) DEFAULT NULL AFTER student_id,
    ADD KEY idx_bookings_equipment_unit (equipment_unit_id),
    ADD CONSTRAINT fk_bookings_equipment_unit
        FOREIGN KEY (equipment_unit_id) REFERENCES equipment_units (id)
        ON UPDATE CASCADE
        ON DELETE RESTRICT;

DELIMITER //
CREATE PROCEDURE rolim_seed_equipment_units()
BEGIN
    DECLARE finished BOOLEAN DEFAULT FALSE;
    DECLARE equipmentId INT UNSIGNED;
    DECLARE equipmentQrId VARCHAR(32);
    DECLARE totalQuantity INT UNSIGNED;
    DECLARE availableQuantity INT UNSIGNED;
    DECLARE unitNumber INT UNSIGNED;

    DECLARE equipmentCursor CURSOR FOR
        SELECT id, qr_id, total_qty, available_qty FROM equipment ORDER BY id;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET finished = TRUE;

    OPEN equipmentCursor;
    equipmentLoop: LOOP
        FETCH equipmentCursor INTO equipmentId, equipmentQrId, totalQuantity, availableQuantity;
        IF finished THEN
            LEAVE equipmentLoop;
        END IF;

        SET unitNumber = 1;
        WHILE unitNumber <= totalQuantity DO
            INSERT INTO equipment_units (equipment_id, qr_id, status)
            VALUES (
                equipmentId,
                IF(unitNumber = 1, equipmentQrId, CONCAT(equipmentQrId, '-U', LPAD(unitNumber, 4, '0'))),
                IF(unitNumber <= availableQuantity, 'Available', 'Booked')
            );
            SET unitNumber = unitNumber + 1;
        END WHILE;
    END LOOP;
    CLOSE equipmentCursor;
END//
CALL rolim_seed_equipment_units()//
DROP PROCEDURE rolim_seed_equipment_units//

UPDATE bookings b
INNER JOIN users u ON u.id = b.user_id
SET b.department = u.department
WHERE b.department IS NULL//

CREATE PROCEDURE rolim_assign_existing_booking_units()
BEGIN
    DECLARE finished BOOLEAN DEFAULT FALSE;
    DECLARE bookingId INT UNSIGNED;
    DECLARE equipmentId INT UNSIGNED;
    DECLARE availableUnitId INT UNSIGNED;

    DECLARE bookingCursor CURSOR FOR
        SELECT id, equipment_id
        FROM bookings
        WHERE status = 'Booked' AND equipment_unit_id IS NULL
        ORDER BY equipment_id, booked_at, id;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET finished = TRUE;

    OPEN bookingCursor;
    bookingLoop: LOOP
        FETCH bookingCursor INTO bookingId, equipmentId;
        IF finished THEN
            LEAVE bookingLoop;
        END IF;

        SET availableUnitId = (
            SELECT eu.id
            FROM equipment_units eu
            LEFT JOIN bookings assigned ON assigned.equipment_unit_id = eu.id
            WHERE eu.equipment_id = equipmentId
              AND eu.status = 'Booked'
              AND assigned.id IS NULL
            ORDER BY eu.id
            LIMIT 1
        );
        IF availableUnitId IS NOT NULL THEN
            UPDATE bookings
            SET equipment_unit_id = availableUnitId
            WHERE id = bookingId AND equipment_unit_id IS NULL;
        END IF;
    END LOOP;
    CLOSE bookingCursor;
END//
CALL rolim_assign_existing_booking_units()//
DROP PROCEDURE rolim_assign_existing_booking_units//
DELIMITER ;
