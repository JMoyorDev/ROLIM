USE rolim_db;

ALTER TABLE equipment_units
    MODIFY status ENUM('Available', 'Booked', 'Collected') NOT NULL DEFAULT 'Available';

ALTER TABLE bookings
    MODIFY status ENUM('Booked', 'Collected', 'Returned') NOT NULL DEFAULT 'Booked',
    ADD COLUMN collected_at TIMESTAMP NULL DEFAULT NULL AFTER booked_at;

UPDATE equipment e
LEFT JOIN (
    SELECT equipment_id, COUNT(*) AS in_lab_qty
    FROM equipment_units
    WHERE status IN ('Available', 'Booked')
    GROUP BY equipment_id
) units ON units.equipment_id = e.id
SET e.available_qty = COALESCE(units.in_lab_qty, 0);
