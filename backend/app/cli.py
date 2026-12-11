"""CLI commands for EventSphere administration (e.g., admin bootstrap)."""

import argparse
import os
import sys
from app.database.connection import SessionLocal
from app.services.auth_service import create_admin_user
from app.utils.exceptions import ConflictError


def main() -> int:
    parser = argparse.ArgumentParser(description="EventSphere Management CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    admin_parser = subparsers.add_parser("create-admin", help="Bootstrap an admin user")
    admin_parser.add_argument("--name", default=os.getenv("ADMIN_NAME"))
    admin_parser.add_argument("--email", default=os.getenv("ADMIN_EMAIL"))
    admin_parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD"))

    args = parser.parse_args()

    if args.command == "create-admin":
        if not args.name or not args.email or not args.password:
            print(
                "Error: --name, --email, and --password (or ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD) are required.",
                file=sys.stderr,
            )
            return 1
        if len(args.password) < 8:
            print("Error: Admin password must be at least 8 characters.", file=sys.stderr)
            return 1

        db = SessionLocal()
        try:
            admin = create_admin_user(db, args.name, args.email, args.password)
            print(f"Created admin user: {admin.email} (id={admin.id})")
            return 0
        except ConflictError as exc:
            print(f"Notice: {exc.message}")
            return 0
        finally:
            db.close()

    return 1


if __name__ == "__main__":
    raise SystemExit(main())
