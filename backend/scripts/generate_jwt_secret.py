"""Generate a cryptographically random JWT secret key and optional local .env scaffold."""

from pathlib import Path
import secrets


def main() -> None:
    secret = secrets.token_urlsafe(48)
    print("Generated 48-byte URL-safe JWT_SECRET_KEY:")
    print(secret)

    backend_dir = Path(__file__).resolve().parent.parent
    env_example = backend_dir / ".env.example"
    env_file = backend_dir / ".env"

    if not env_file.exists() and env_example.exists():
        content = env_example.read_text(encoding="utf-8")
        content = content.replace("JWT_SECRET_KEY=", f"JWT_SECRET_KEY={secret}", 1)
        env_file.write_text(content, encoding="utf-8")
        print(f"Created {env_file} from .env.example with generated JWT_SECRET_KEY.")
        print("Remember to populate MYSQL_HEALTH_PASSWORD, MYSQL_WELFARE_PASSWORD, and GEMINI_API_KEY.")
    else:
        print("Skipped overwriting existing backend/.env; copy the secret above into JWT_SECRET_KEY.")


if __name__ == "__main__":
    main()
