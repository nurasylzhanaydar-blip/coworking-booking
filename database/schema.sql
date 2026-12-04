-- 1. Қолданушылар кестесі
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 2. Коворкинг аймақтары кестесі
CREATE TABLE zones (
    id SERIAL PRIMARY KEY,
    name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT
);

-- 3. Жұмыс орындары / бөлмелері кестесі (1:N байланыс -> zones)
CREATE TABLE workspaces (
    id SERIAL PRIMARY KEY,
    zone_id INT NOT NULL REFERENCES zones(id) ON DELETE CASCADE,
    title VARCHAR(120) NOT NULL,
    capacity INT NOT NULL DEFAULT 1 CHECK (capacity > 0),
    hourly_rate NUMERIC(10, 2) NOT NULL CHECK (hourly_rate >= 0),
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Брондаулар кестесі (N:M байланыс -> users және workspaces)
CREATE TABLE bookings (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    workspace_id INT NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP NOT NULL,
    total_price NUMERIC(10, 2) NOT NULL CHECK (total_price >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'confirmed'
        CHECK (status IN ('pending', 'confirmed', 'cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_booking_time_order CHECK (end_time > start_time)
);

-- Іздеу мен JOIN сұраныстарын жылдамдату үшін индекстер
CREATE INDEX idx_workspaces_zone_id ON workspaces(zone_id);
CREATE INDEX idx_bookings_user_id ON bookings(user_id);
CREATE INDEX idx_bookings_workspace_id ON bookings(workspace_id);
CREATE INDEX idx_bookings_time_range ON bookings(workspace_id, start_time, end_time);

-- ==========================================
-- Бастапқы тесттік деректер (Seed data)
-- ==========================================

-- Ескерту: Нақты жүйеге кіру үшін /api/auth/register арқылы қолданушы тіркеңіз,
-- ал админ рөлін беру үшін SQL-де role бағанын 'admin' деп жаңартыңыз.
INSERT INTO users (full_name, email, password_hash, role) VALUES
('Әкімші Админ', 'admin@coworking.kz', '$2b$10$examplehashforadminaccount123456', 'admin'),
('Айдос Серікұлы', 'aidos@example.com', '$2b$10$examplehashforuseraidos1234567', 'user'),
('Мадина Нұрланқызы', 'madina@example.com', '$2b$10$examplehashformadina12345678', 'user');

INSERT INTO zones (name, description) VALUES
('Open Space', 'Ортақ жұмыс аймағы, ыңғайлы үстелдер және жылдам Wi-Fi'),
('Meeting Room', 'Командалық кездесулер мен презентацияларға арналған бөлме'),
('Zoom Booth', 'Онлайн қоңыраулар мен сұхбаттарға арналған дыбыс өткізбейтін кабина'),
('Private Office', 'Командаға арналған жеке жабық кабинет');

INSERT INTO workspaces (zone_id, title, capacity, hourly_rate, is_available) VALUES
(1, 'Үстел №1 (Терезе жаны)', 1, 1200.00, TRUE),
(1, 'Үстел №2 (Орталық аймақ)', 1, 1200.00, TRUE),
(2, 'Переговорка A (TV + Маркер тақтасы)', 8, 6500.00, TRUE),
(3, 'Кабина Zoom-1', 1, 1800.00, TRUE),
(4, 'Кабинет Team-1 (6 адамға дейін)', 6, 8000.00, TRUE);

INSERT INTO bookings (user_id, workspace_id, start_time, end_time, total_price, status) VALUES
(2, 1, '2026-12-05 10:00:00', '2026-12-05 13:00:00', 3600.00, 'confirmed'),
(3, 3, '2026-12-05 14:00:00', '2026-12-05 16:00:00', 13000.00, 'confirmed');