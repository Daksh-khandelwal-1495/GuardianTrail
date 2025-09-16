-- GuardianTrail Database Schema
-- Smart Tourist Safety Monitoring System

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- Users table (tourists, police, admins)
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    phone VARCHAR(20),
    password_hash VARCHAR(255) NOT NULL,
    user_type VARCHAR(20) CHECK (user_type IN ('tourist', 'police', 'admin', 'tourism_dept')) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    profile_image VARCHAR(255),
    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_login TIMESTAMP
);

-- Digital Tourist IDs (Blockchain-backed)
CREATE TABLE digital_ids (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tourist_id UUID REFERENCES users(id) ON DELETE CASCADE,
    blockchain_address VARCHAR(42) NOT NULL,
    transaction_hash VARCHAR(66),
    qr_code VARCHAR(255),
    kyc_document_type VARCHAR(20) CHECK (kyc_document_type IN ('aadhaar', 'passport', 'voter_id')) NOT NULL,
    kyc_document_number VARCHAR(50) NOT NULL,
    issued_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP NOT NULL,
    is_active BOOLEAN DEFAULT TRUE,
    issuing_authority VARCHAR(100),
    verification_status VARCHAR(20) DEFAULT 'pending'
);

-- Tourist profiles and itineraries
CREATE TABLE tourist_profiles (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    nationality VARCHAR(50),
    age INTEGER,
    gender VARCHAR(10),
    emergency_contact_name VARCHAR(100),
    emergency_contact_phone VARCHAR(20),
    emergency_contact_relation VARCHAR(50),
    medical_conditions TEXT,
    preferred_language VARCHAR(20) DEFAULT 'en',
    safety_score INTEGER DEFAULT 100,
    tracking_enabled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Trip itineraries
CREATE TABLE itineraries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tourist_id UUID REFERENCES users(id) ON DELETE CASCADE,
    trip_name VARCHAR(100) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    planned_locations TEXT[], -- Array of location names
    accommodation_details JSONB,
    transportation_details JSONB,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'completed', 'cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Geofence zones (safe/unsafe areas)
CREATE TABLE geofence_zones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    description TEXT,
    zone_type VARCHAR(20) CHECK (zone_type IN ('safe', 'caution', 'danger', 'restricted')) NOT NULL,
    geometry GEOMETRY(POLYGON, 4326) NOT NULL,
    risk_level INTEGER CHECK (risk_level >= 1 AND risk_level <= 10) DEFAULT 1,
    active_from TIME DEFAULT '00:00:00',
    active_to TIME DEFAULT '23:59:59',
    created_by UUID REFERENCES users(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Location tracking
CREATE TABLE location_history (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tourist_id UUID REFERENCES users(id) ON DELETE CASCADE,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    accuracy DECIMAL(10, 2),
    altitude DECIMAL(10, 2),
    speed DECIMAL(10, 2),
    heading DECIMAL(5, 2),
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    battery_level INTEGER,
    is_manual BOOLEAN DEFAULT FALSE,
    geofence_zone_id UUID REFERENCES geofence_zones(id)
);

-- Alerts and incidents
CREATE TABLE alerts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    tourist_id UUID REFERENCES users(id) ON DELETE CASCADE,
    alert_type VARCHAR(30) CHECK (alert_type IN ('sos', 'geofence', 'anomaly', 'health', 'manual')) NOT NULL,
    severity VARCHAR(20) CHECK (severity IN ('low', 'medium', 'high', 'critical')) NOT NULL,
    status VARCHAR(20) DEFAULT 'active' CHECK (status IN ('active', 'acknowledged', 'resolved', 'false_alarm')),
    title VARCHAR(100) NOT NULL,
    description TEXT,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    metadata JSONB, -- Additional alert-specific data
    assigned_to UUID REFERENCES users(id), -- Police officer assigned
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    acknowledged_at TIMESTAMP,
    resolved_at TIMESTAMP
);

-- E-FIR (Electronic First Information Report)
CREATE TABLE e_firs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    fir_number VARCHAR(20) UNIQUE NOT NULL,
    tourist_id UUID REFERENCES users(id),
    alert_id UUID REFERENCES alerts(id),
    complaint_type VARCHAR(50) NOT NULL,
    incident_date TIMESTAMP NOT NULL,
    incident_location VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    witness_details JSONB,
    evidence_files TEXT[], -- Array of file paths
    investigating_officer UUID REFERENCES users(id),
    status VARCHAR(20) DEFAULT 'registered' CHECK (status IN ('registered', 'investigating', 'closed')),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Police stations and coverage areas
CREATE TABLE police_stations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    station_name VARCHAR(100) NOT NULL,
    station_code VARCHAR(20) UNIQUE NOT NULL,
    address TEXT NOT NULL,
    latitude DECIMAL(10, 8) NOT NULL,
    longitude DECIMAL(11, 8) NOT NULL,
    phone VARCHAR(20),
    email VARCHAR(100),
    coverage_area GEOMETRY(POLYGON, 4326),
    officer_in_charge UUID REFERENCES users(id),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Risk zones and crime data
CREATE TABLE risk_zones (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    zone_name VARCHAR(100) NOT NULL,
    geometry GEOMETRY(POLYGON, 4326) NOT NULL,
    risk_score INTEGER CHECK (risk_score >= 1 AND risk_score <= 10) NOT NULL,
    crime_types TEXT[], -- Array of common crimes
    safety_tips TEXT,
    last_incident_date TIMESTAMP,
    incident_count INTEGER DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- System notifications
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    recipient_id UUID REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(100) NOT NULL,
    message TEXT NOT NULL,
    notification_type VARCHAR(30) NOT NULL,
    is_read BOOLEAN DEFAULT FALSE,
    metadata JSONB,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- API usage tracking
CREATE TABLE api_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id),
    endpoint VARCHAR(100) NOT NULL,
    method VARCHAR(10) NOT NULL,
    status_code INTEGER NOT NULL,
    response_time INTEGER, -- in milliseconds
    ip_address INET,
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_users_email ON users(email);
CREATE INDEX idx_users_type ON users(user_type);
CREATE INDEX idx_digital_ids_tourist ON digital_ids(tourist_id);
CREATE INDEX idx_digital_ids_active ON digital_ids(is_active);
CREATE INDEX idx_location_history_tourist_time ON location_history(tourist_id, timestamp);
CREATE INDEX idx_alerts_tourist ON alerts(tourist_id);
CREATE INDEX idx_alerts_status ON alerts(status);
CREATE INDEX idx_alerts_created_at ON alerts(created_at);
CREATE INDEX idx_geofence_zones_type ON geofence_zones(zone_type);

-- Spatial indexes
CREATE INDEX idx_geofence_zones_geometry ON geofence_zones USING GIST(geometry);
CREATE INDEX idx_police_stations_location ON police_stations USING GIST(ST_Point(longitude, latitude));
CREATE INDEX idx_risk_zones_geometry ON risk_zones USING GIST(geometry);

-- Functions for automatic timestamp updates
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Triggers for updated_at
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tourist_profiles_updated_at BEFORE UPDATE ON tourist_profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_itineraries_updated_at BEFORE UPDATE ON itineraries FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_geofence_zones_updated_at BEFORE UPDATE ON geofence_zones FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_e_firs_updated_at BEFORE UPDATE ON e_firs FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_risk_zones_updated_at BEFORE UPDATE ON risk_zones FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert sample data
INSERT INTO users (username, email, phone, password_hash, user_type, full_name) VALUES
('admin', 'admin@guardiantrail.com', '+91-9999999999', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', 'System Administrator'),
('police_station_1', 'police1@guardiantrail.com', '+91-9999999998', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'police', 'Inspector Rajesh Kumar'),
('tourism_dept', 'tourism@guardiantrail.com', '+91-9999999997', '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'tourism_dept', 'Tourism Officer Priya Sharma');

-- Sample geofence zones
INSERT INTO geofence_zones (name, description, zone_type, geometry, risk_level) VALUES
('Shillong Safe Zone', 'Main tourist area in Shillong', 'safe', ST_GeomFromText('POLYGON((91.8700 25.5700, 91.9000 25.5700, 91.9000 25.6000, 91.8700 25.6000, 91.8700 25.5700))', 4326), 2),
('Cherrapunji Restricted Area', 'Landslide prone area near Cherrapunji', 'danger', ST_GeomFromText('POLYGON((91.7000 25.2500, 91.7300 25.2500, 91.7300 25.2800, 91.7000 25.2800, 91.7000 25.2500))', 4326), 8);

COMMIT;