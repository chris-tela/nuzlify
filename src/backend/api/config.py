"""
Configuration settings for the API.
Loads OAuth provider credentials and other settings from environment variables.
"""
import os
from dotenv import load_dotenv

load_dotenv()

# OAuth Configuration
# Google OAuth
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID")
GOOGLE_CLIENT_SECRET = os.getenv("GOOGLE_CLIENT_SECRET")
GOOGLE_REDIRECT_URI = os.getenv("GOOGLE_REDIRECT_URI", "http://localhost:8000/api/auth/google/callback")

# Where Google sign-in returns to when it was started in the mobile app.
MOBILE_CALLBACK_URL = "nuzlify://auth/callback"

# Sign in with Apple (the iOS app). Client ID is the app's bundle ID; the key is the .p8 file's contents.
APPLE_CLIENT_ID = os.getenv("APPLE_CLIENT_ID")
APPLE_TEAM_ID = os.getenv("APPLE_TEAM_ID")
APPLE_KEY_ID = os.getenv("APPLE_KEY_ID")
APPLE_PRIVATE_KEY = os.getenv("APPLE_PRIVATE_KEY")

# JWT Configuration
SECRET_KEY = os.getenv("SECRET_KEY")
ENVIRONMENT = os.getenv("ENVIRONMENT", "development")

if not SECRET_KEY:
    if ENVIRONMENT == "production":
        raise RuntimeError(
            "FATAL: SECRET_KEY environment variable is required in production. "
            "Generate one with: python -c \"import secrets; print(secrets.token_hex(32))\""
        )
    import warnings
    warnings.warn(
        "SECRET_KEY not set — using insecure default for development only.",
        stacklevel=2,
    )
    SECRET_KEY = "dev-only-insecure-key-do-not-use-in-production"
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 30  # 30 days

# API Configuration
API_BASE_URL = os.getenv("API_BASE_URL", "http://localhost:5173")
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173")

# OAuth Provider URLs
GOOGLE_AUTHORIZATION_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo"


