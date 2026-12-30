CREATE DATABASE IF NOT EXISTS `Merz_anuncios`
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `Merz_anuncios`;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','user') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(100) NOT NULL UNIQUE,
  name VARCHAR(120) NOT NULL UNIQUE,
  is_in_nav BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS category_pages (
  category_id BIGINT UNSIGNED NOT NULL PRIMARY KEY,
  hero_title VARCHAR(180) NULL,
  hero_description VARCHAR(500) NULL,
  banner_image VARCHAR(500) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_category_pages_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS images (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  file_name VARCHAR(255) NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(100) NOT NULL,
  file_size BIGINT UNSIGNED NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_images_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(220) NOT NULL,
  image_url VARCHAR(500) NULL,
  seat_map_url VARCHAR(500) NULL,
  ticket_zones JSON NULL,
  event_date DATE NOT NULL,
  event_time TIME NULL,
  category_id BIGINT UNSIGNED NULL,
  location VARCHAR(240) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'PEN',
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_on_home BOOLEAN NOT NULL DEFAULT FALSE,
  home_card JSON NULL,
  is_home_only BOOLEAN NOT NULL DEFAULT FALSE,
  is_in_collections BOOLEAN NOT NULL DEFAULT FALSE,
  is_page_event BOOLEAN NOT NULL DEFAULT FALSE,
  page_category VARCHAR(120) NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_events_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_events_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_events_date (event_date), INDEX idx_events_featured (is_featured, is_published),
  INDEX idx_events_page (is_page_event, is_published, id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_extra_categories (
  event_id BIGINT UNSIGNED NOT NULL,
  category_id BIGINT UNSIGNED NOT NULL,
  PRIMARY KEY (event_id, category_id),
  CONSTRAINT fk_extra_event FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  CONSTRAINT fk_extra_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_inquiries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  contact_name VARCHAR(120) NOT NULL,
  contact_phone VARCHAR(30) NOT NULL,
  contact_email VARCHAR(254) NOT NULL,
  category VARCHAR(120) NULL,
  event_date DATE NOT NULL,
  location VARCHAR(240) NOT NULL,
  services VARCHAR(512) NOT NULL,
  accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS contact_requests (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  request_type VARCHAR(120) NOT NULL,
  document_number VARCHAR(20) NOT NULL,
  subject VARCHAR(160) NOT NULL,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  message VARCHAR(500) NOT NULL,
  accepted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_contact_requests_created (created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS event_submissions (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(220) NOT NULL,
  category_id BIGINT UNSIGNED NULL,
  category_label VARCHAR(120) NOT NULL,
  image_url VARCHAR(500) NULL,
  seat_map_url VARCHAR(500) NULL,
  event_date DATE NOT NULL,
  event_time TIME NULL,
  location VARCHAR(240) NOT NULL,
  contact_phone VARCHAR(40) NULL,
  base_price DECIMAL(10,2) NOT NULL DEFAULT 0,
  commission_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'PEN',
  status ENUM('awaiting_payment','payment_pending','payment_confirmed','awaiting_review','approved','rejected') NOT NULL DEFAULT 'awaiting_review',
  published_event_id BIGINT UNSIGNED NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_event_submissions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_event_submissions_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  CONSTRAINT fk_event_submissions_event FOREIGN KEY (published_event_id) REFERENCES events(id) ON DELETE SET NULL,
  INDEX idx_event_submissions_status (status, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS football_matches (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  home_team VARCHAR(140) NOT NULL,
  away_team VARCHAR(140) NOT NULL,
  image_url VARCHAR(500) NULL,
  seat_map_url VARCHAR(500) NULL,
  ticket_zones JSON NULL,
  match_date DATE NOT NULL,
  match_time TIME NULL,
  stadium VARCHAR(220) NOT NULL,
  city VARCHAR(120) NOT NULL,
  price DECIMAL(10,2) NOT NULL DEFAULT 0,
  currency CHAR(3) NOT NULL DEFAULT 'PEN',
  is_in_collections BOOLEAN NOT NULL DEFAULT TRUE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS orders (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  status ENUM('pending','paid','cancelled','refunded') NOT NULL DEFAULT 'pending',
  total DECIMAL(12,2) NOT NULL,
  currency CHAR(3) NOT NULL DEFAULT 'PEN',
  culqi_order_id VARCHAR(60) NULL UNIQUE,
  culqi_method VARCHAR(30) NULL,
  culqi_charge_id VARCHAR(60) NULL UNIQUE,
  culqi_source_id VARCHAR(90) NULL,
  culqi_device_id VARCHAR(60) NULL,
  culqi_charge_state ENUM('none','processing','3ds_required','unknown','paid') NOT NULL DEFAULT 'none',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id),
  INDEX idx_orders_user (user_id, created_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS order_items (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  order_id BIGINT UNSIGNED NOT NULL,
  item_type ENUM('event','football','publication_fee') NOT NULL,
  item_id BIGINT UNSIGNED NOT NULL,
  title_snapshot VARCHAR(240) NOT NULL,
  ticket_zone VARCHAR(100) NULL,
  unit_price DECIMAL(10,2) NOT NULL,
  quantity SMALLINT UNSIGNED NOT NULL,
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS site_settings (
  setting_key VARCHAR(100) NOT NULL PRIMARY KEY,
  setting_value JSON NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT IGNORE INTO categories (slug, name) VALUES
  ('futbol',CONVERT(0x46C3BA74626F6C USING utf8mb4)),('folklore','Folklore'),('cumbia','Cumbia'),('salsa','Salsa'),
  ('teatro','Teatro'),('deportes','Deportes'),('rock','Rock'),('conciertos','Conciertos'),
  ('turismo','Turismo'),('sorteos','Sorteos'),('entretenimiento','Entretenimiento');
