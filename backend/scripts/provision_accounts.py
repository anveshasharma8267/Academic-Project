"""Secure CLI provisioning script for NGO and Government accounts (never exposed publicly)."""

import argparse
from getpass import getpass
from pathlib import Path
import sys

from sqlalchemy import select

BACKEND_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_ROOT))

from app.database import WelfareSessionLocal
from app.models.welfare_models import GovernmentAccount, NgoAccount, NgoProfile
from app.services.audit_service import log_welfare_event
from app.utils.security import hash_password
from app.utils.validators import validate_password_strength


def provision_ngo(args: argparse.Namespace) -> None:
    password = args.password or getpass("Enter initial password for NGO worker: ")
    validate_password_strength(password)

    with WelfareSessionLocal() as db:
        ngo = db.scalar(
            select(NgoProfile).where(NgoProfile.registration_number == args.registration_number)
        )
        if ngo is None:
            ngo = NgoProfile(
                ngo_name=args.ngo_name,
                registration_number=args.registration_number,
                email=args.ngo_email.lower(),
                phone=args.phone,
                state=args.state,
                district=args.district,
                address=args.address,
                verification_status="VERIFIED",
            )
            db.add(ngo)
            db.flush()
            print(f"Created NGO organization '{ngo.ngo_name}' (ngo_id={ngo.ngo_id}).")

        existing_acc = db.scalar(select(NgoAccount).where(NgoAccount.email == args.email.lower()))
        if existing_acc is not None:
            raise ValueError(f"NGO account already exists for {args.email}.")

        account = NgoAccount(
            ngo_id=ngo.ngo_id,
            full_name=args.full_name,
            email=args.email.lower(),
            password_hash=hash_password(password),
            is_active=True,
        )
        db.add(account)
        db.flush()
        log_welfare_event(
            db,
            actor_role="SYSTEM",
            actor_id=None,
            action="NGO_ACCOUNT_PROVISIONED",
            resource_type="ngo_account",
            resource_id=str(account.account_id),
        )
        db.commit()
        print(f"Provisioned NGO worker account id={account.account_id} ({account.email}).")


def provision_government(args: argparse.Namespace) -> None:
    password = args.password or getpass("Enter initial password for Government official: ")
    validate_password_strength(password)

    with WelfareSessionLocal() as db:
        existing = db.scalar(
            select(GovernmentAccount).where(GovernmentAccount.email == args.email.lower())
        )
        if existing is not None:
            raise ValueError(f"Government account already exists for {args.email}.")

        gov = GovernmentAccount(
            full_name=args.full_name,
            email=args.email.lower(),
            password_hash=hash_password(password),
            department=args.department,
            designation=args.designation,
            assigned_state=args.state,
            assigned_district=args.district or None,
            is_active=True,
        )
        db.add(gov)
        db.flush()
        log_welfare_event(
            db,
            actor_role="SYSTEM",
            actor_id=None,
            action="GOVERNMENT_ACCOUNT_PROVISIONED",
            resource_type="government_account",
            resource_id=str(gov.government_id),
        )
        db.commit()
        print(f"Provisioned Government official account id={gov.government_id} ({gov.email}).")


def main() -> None:
    parser = argparse.ArgumentParser(description="Provision privileged NGO or Government accounts.")
    sub = parser.add_subparsers(dest="command", required=True)

    ngo_cmd = sub.add_parser("ngo", help="Create an NGO organization (if new) and NGO worker account")
    ngo_cmd.add_argument("--ngo-name", required=True)
    ngo_cmd.add_argument("--registration-number", required=True)
    ngo_cmd.add_argument("--ngo-email", required=True)
    ngo_cmd.add_argument("--phone", required=True)
    ngo_cmd.add_argument("--state", required=True)
    ngo_cmd.add_argument("--district", required=True)
    ngo_cmd.add_argument("--address", required=True)
    ngo_cmd.add_argument("--full-name", required=True)
    ngo_cmd.add_argument("--email", required=True)
    ngo_cmd.add_argument("--password", required=False)

    gov_cmd = sub.add_parser("government", help="Create a Government monitoring account")
    gov_cmd.add_argument("--full-name", required=True)
    gov_cmd.add_argument("--email", required=True)
    gov_cmd.add_argument("--department", required=True)
    gov_cmd.add_argument("--designation", required=True)
    gov_cmd.add_argument("--state", required=True)
    gov_cmd.add_argument("--district", required=False, default="")
    gov_cmd.add_argument("--password", required=False)

    args = parser.parse_args()
    if args.command == "ngo":
        provision_ngo(args)
    else:
        provision_government(args)


if __name__ == "__main__":
    main()
