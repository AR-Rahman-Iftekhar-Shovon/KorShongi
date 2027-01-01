"""Admin commands, run on the server itself (that access is what makes the resets safe).

Usage: python -m app.cli create-user | reset-authenticator | reset-password | seed-demo
       | load-starter-lists
"""

import argparse
import getpass
import sys

import segno

from app.db.session import _session_factory
from app.services import auth_service, demo_data, starter_lists


def _ask_new_password() -> str | None:
    password = getpass.getpass(f"Password (min {auth_service.MIN_PASSWORD_LENGTH} characters): ")
    if password != getpass.getpass("Repeat password: "):
        print("Passwords do not match.")
        return None
    return password


def _show_authenticator(uri: str) -> None:
    print("\nScan this QR code with Google Authenticator (or any authenticator app):\n")
    if hasattr(sys.stdout, "reconfigure"):
        # QR blocks are Unicode; old Windows code pages cannot print them
        sys.stdout.reconfigure(encoding="utf-8")
    segno.make(uri, error="m").terminal(compact=True)
    print("\nCannot scan? In the app choose + > Enter a setup key and type the secret from this link:")
    print(f"  {uri}\n")


def create_user() -> int:
    username = input("Username: ").strip()
    display_name = input("Display name (shown in the app): ").strip() or username
    password = _ask_new_password()
    if password is None:
        return 1
    with _session_factory()() as db:
        try:
            account = auth_service.create_adviser(db, username, display_name, password)
        except ValueError as e:
            print(e)
            return 1
    print("\nAccount created.")
    _show_authenticator(account.totp_uri)
    return 0


def reset_authenticator() -> int:
    print("This replaces the authenticator code (lost or new phone) and logs out every device.")
    if input("Type RESET to continue: ").strip() != "RESET":
        print("Nothing changed.")
        return 1
    with _session_factory()() as db:
        try:
            uri = auth_service.reset_authenticator(db)
        except ValueError as e:
            print(e)
            return 1
    print("\nDone. Delete the old Korshongi entry from the authenticator app, then add the new one.")
    _show_authenticator(uri)
    return 0


def reset_password() -> int:
    print("This sets a new password and logs out every device.")
    password = _ask_new_password()
    if password is None:
        return 1
    with _session_factory()() as db:
        try:
            auth_service.reset_password(db, password)
        except ValueError as e:
            print(e)
            return 1
    print("Password changed. Log in again on each device.")
    return 0


def seed_demo() -> int:
    with _session_factory()() as db:
        try:
            count = demo_data.add_demo_clients(db)
        except ValueError as e:
            print(e)
            return 1
    print(f"Added {count} made-up clients (one of them archived).")
    return 0


def load_starter_lists() -> int:
    with _session_factory()() as db:
        added = starter_lists.add_starter_lists(db)
    print(f"Added {added} kinds of work with their paper lists. Existing ones were not changed.")
    return 0


COMMANDS = {
    "create-user": create_user,
    "reset-authenticator": reset_authenticator,
    "reset-password": reset_password,
    "seed-demo": seed_demo,
    "load-starter-lists": load_starter_lists,
}


def main() -> int:
    parser = argparse.ArgumentParser(prog="python -m app.cli")
    parser.add_argument("command", choices=list(COMMANDS))
    return COMMANDS[parser.parse_args().command]()


if __name__ == "__main__":
    sys.exit(main())
