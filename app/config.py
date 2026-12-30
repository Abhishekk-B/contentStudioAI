
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):

    # Application configuration
    APP_NAME: str = "Instagram AI Automation"
    APP_ENV: str = "development"
    DEBUG: bool = True

    # PostgreSQL configuration
    POSTGRES_USER: str
    POSTGRES_PASSWORD: str
    POSTGRES_DB: str

    # Database connection
    DATABASE_URL: str
    
    # OpenAI configuration
    OPENAI_API_KEY: str | None = None
    OPENAI_MODEL: str = "gpt-6.3-astra"
    
    # Gemini
    GEMINI_API_KEY: str | None = None
    GEMINI_MODEL: str = "gemini-3.8-flash"
    GEMINI_FALLBACK_MODELS: str = "gemini-3.8-flash,gemini-3.6-flash,gemini-3.1-flash-lite"

    # AI request reliability
    AI_REQUEST_TIMEOUT_SECONDS: int = 45

    # Media storage
    MEDIA_DIR: str = "media"

    # Image generation configuration
    DEFAULT_IMAGE_PROVIDER: str = "openai"
    IMAGE_REQUEST_TIMEOUT_SECONDS: int = 90
    GEMINI_IMAGE_MODEL: str = "gemini-2.5-flash-image"
    GEMINI_IMAGE_FALLBACK_MODELS: str = "gemini-3.1-flash-lite-image,gemini-3.1-flash-image"
    OPENAI_IMAGE_MODEL: str = "gpt-image-1-mini"
    OPENAI_IMAGE_FALLBACK_MODELS: str = "gpt-image-1,gpt-image-1.5"

    # AI provider
    DEFAULT_AI_PROVIDER: str = "gemini"

    # Application timezone
    TIMEZONE: str = "Asia/Kolkata"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"
    )


settings = Settings()
