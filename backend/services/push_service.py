
import json
import os
from pathlib import Path

from dotenv import load_dotenv
from pywebpush import WebPushException, webpush

load_dotenv()

VAPID_PRIVATE_KEY_PATH = os.getenv("VAPID_PRIVATE_KEY_PATH", "private_key.pem")
VAPID_SUBJECT = os.getenv("VAPID_SUBJECT")

PROJECT_ROOT = Path(__file__).resolve().parents[2]
PRIVATE_KEY_PATH = PROJECT_ROOT / VAPID_PRIVATE_KEY_PATH


def send_push_notification(
    subscription_info: dict,
    title: str,
    message: str,
    notification_url: str = "/",
):
    if not VAPID_SUBJECT:
        raise RuntimeError("VAPID_SUBJECT is missing from the .env file.")

    if not PRIVATE_KEY_PATH.exists():
        raise RuntimeError("VAPID private key file was not found.")

    payload = {
        "title": title,
        "body": message,
        "url": notification_url,
    }

    try:
        webpush(
            subscription_info=subscription_info,
            data=json.dumps(payload),
            vapid_private_key=str(PRIVATE_KEY_PATH),
            vapid_claims={
                "sub": VAPID_SUBJECT,
            },
        )

        return True

    except WebPushException:
        raise
