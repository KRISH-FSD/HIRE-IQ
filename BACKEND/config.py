# config.py — Central configuration for HireIQ backend
# This class holds all sensitive settings in one place.
# In production, these values should come from environment variables.

class Config:
    # MySQL connection string
    # Format: mysql+pymysql://username:password@host:port/database_name
    SQLALCHEMY_DATABASE_URI = "mysql+pymysql://root:%40Krish316208@127.0.0.1:3306/hireiq_db"

    # Disabling this saves memory — we don't need change-tracking signals
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Secret key for signing JWT tokens — change this in production!
    JWT_SECRET_KEY = "hireiq-super-secret-key-change-in-production"