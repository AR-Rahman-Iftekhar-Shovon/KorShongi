"""Admin commands. Usage: python -m app.cli create-user"""

import argparse
import getpass
import sys

import segno

from app.db.session import _session_factory
from app.services import auth_service


def create_user() -> int:
    username = input("Username: ").strip()
    display_name = input("Display name (shown in the app): ").strip() or username
    password = getpass.getpass(f"Password (min {auth_service.MIN_PASSWORD_LENGTH} characters): ")
    if password != getpass.getpass("Repeat password: "):
        print("Passwords do not match.")
        return 1
    with _session_factory()() as db:
        try:
            account = auth_service.create_adviser(db, username, display_name, password)
        except ValueError as e:
            print(e)
            return 1
    print("\nAccount created. Scan this QR code with Google Authenticator (or any authenticator app):\n")
    if hasattr(sys.stdout, "reconfigure"):
        # QR blocks are Unicode; old Windows code pages cannot print them
        sys.stdout.reconfigure(encoding="utf-8")
    segno.make(account.totp_uri, error="m").terminal(compact=True)
    print("\nCannot scan? In the app choose + > Enter a setup key and type the secret from this link:")
    print(f"  {account.totp_uri}\n")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    parser.add_argument("command", choices=["create-user"])
    args = parser.parse_args()
    return {"create-user": create_user}[args.command]()


if __name__ == "__main__":
    sys.exit(main())
