"""Small CLI utility for safe administrator tasks.

Usage (from backend/ with venv active):
    python -m app.cli create-admin --name "Admin" --email admin@example.com --password "YourStrongPassword123"
"""

import argparse

from sqlalchemy import select

from app.core.security import hash_password
from app.db.seed import seed_initial_metadata
from app.db.session import SessionLocal, init_db
from app.models.user import User


def create_admin(name: str, email: str, password: str) -> None:
    if len(password) < 8:
        raise ValueError("Password must be at least 8 characters.")
    normalized_email = email.strip().lower()

    init_db()
    with SessionLocal() as db:
        seed_initial_metadata(db)
        existing = db.scalar(select(User).where(User.email == normalized_email))
        if existing is not None:
            print(f"User already exists with email: {normalized_email} (role={existing.role})")
            return

        admin = User(
            full_name=name.strip(),
            email=normalized_email,
            password_hash=hash_password(password),
            role="admin",
        )
        db.add(admin)
        db.commit()
        print(f"Created admin account: {normalized_email}")


def main() -> None:
    parser = argparse.ArgumentParser(description="AI Question Paper Generator CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    admin_parser = subparsers.add_parser("create-admin", help="Create an administrator account.")
    admin_parser.add_argument("--name", required=True, help="Full name of the administrator.")
    admin_parser.add_argument("--email", required=True, help="Email address.")
    admin_parser.add_argument("--password", required=True, help="Password (min 8 chars).")

    subparsers.add_parser("seed-demo", help="Add an explicitly fictional practice curriculum.")

    args = parser.parse_args()
    if args.command == "seed-demo":
        from app.db.demo import seed_demo
        init_db()
        with SessionLocal() as db:
            print("Demo created." if seed_demo(db) else "Demo already exists.")
    if args.command == "create-admin":
        create_admin(args.name, args.email, args.password)


if __name__ == "__main__":
    main()

