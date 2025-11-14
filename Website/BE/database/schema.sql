-- IOT Dashboard Database Schema
-- Create database and tables for sensor data and action logging

CREATE DATABASE IF NOT EXISTS iot_dashboard;
USE iot_dashboard;

-- Table for storing sensor readings from ESP32
CREATE TABLE IF NOT EXISTS sensor_readings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    temperature FLOAT NOT NULL,
    humidity FLOAT NOT NULL,
    light INT NOT NULL,
    rainfall FLOAT,
    windSpeed FLOAT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_created_at (created_at)
);

-- Table for logging device control actions
CREATE TABLE IF NOT EXISTS action_logs (
    id INT AUTO_INCREMENT PRIMARY KEY,
    device VARCHAR(50) NOT NULL,  -- FAN, AIR_CONDITIONER, LED, or ALL_DEVICES
    action VARCHAR(10) NOT NULL,  -- ON or OFF
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_created_at (created_at),
    INDEX idx_device (device)
);
