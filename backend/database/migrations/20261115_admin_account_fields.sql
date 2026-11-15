USE rolim_db;

ALTER TABLE users
    ADD COLUMN username VARCHAR(50) DEFAULT NULL AFTER id,
    ADD COLUMN full_name VARCHAR(120) DEFAULT NULL AFTER role,
    ADD UNIQUE KEY uq_users_username (username);
