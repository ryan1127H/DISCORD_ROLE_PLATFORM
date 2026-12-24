
import os
from pathlib import Path
from datetime import datetime, timezone

from dotenv import load_dotenv
from pymongo import MongoClient, ReturnDocument
from pymongo.errors import PyMongoError


BOT_DIR = Path(__file__).resolve().parents[1]
load_dotenv(BOT_DIR / ".env")

MONGODB_URI = os.getenv("MONGODB_URI")
MONGODB_DB = os.getenv("MONGODB_DB", "discord_roles")

if not MONGODB_URI:
    raise RuntimeError("MONGODB_URI 설정 안됨")


client = MongoClient(
    MONGODB_URI,
    serverSelectionTimeoutMS=10000,
)

db = client[MONGODB_DB]

applications = db["role_applications"]
cleanup_requests = db["cleanup_requests"]


def check_connection():
    """MongoDB 연결 확인"""

    try:
        client.admin.command("ping")
        print("[MongoDB] 연결 성공")
        return True

    except PyMongoError as error:
        print(f"[MongoDB] 연결 실패: {error}")
        return False

# 본인 확인

def claim_confirmation_application():
    """본인 확인 메시지를 보내야 하는 신청 하나 가져오기"""

    return applications.find_one_and_update(
        {
            "status": "pending",
            "confirmationStatus": {
                "$nin": [
                    "processing",
                    "awaiting_user",
                    "confirmed",
                    "not_owner",
                    "failed",
                ]
            },
        },
        {
            "$set": {
                "confirmationStatus": "processing",
            }
        },
        sort=[("createdAt", 1)],
        return_document=ReturnDocument.AFTER,
    )


def complete_confirmation(application_id, thread_id, message_id):
    """본인 확인 스레드 생성 완료"""

    applications.update_one(
        {
            "_id": application_id,
            "confirmationStatus": "processing",
        },
        {
            "$set": {
                "confirmationStatus": "awaiting_user",
                "confirmationThreadId": str(thread_id),
                "confirmationMessageId": str(message_id),
            },
            "$unset": {
                "confirmationError": "",
            },
        },
    )


def fail_confirmation(application_id, error):
    """본인 확인 메시지 생성 실패"""

    applications.update_one(
        {
            "_id": application_id,
            "confirmationStatus": "processing",
        },
        {
            "$set": {
                "confirmationStatus": "failed",
                "confirmationError": str(error),
            },
        },
    )


def confirm_application_identity(application_id, discord_id):
    """신청자 본인 확인 완료"""

    return applications.update_one(
        {
            "_id": application_id,
            "discordId": str(discord_id),
            "status": "pending",
            "confirmationStatus": "awaiting_user",
        },
        {
            "$set": {
                "confirmationStatus": "confirmed",
                "confirmedAt": datetime.now(timezone.utc),
            },
        },
    )


def reject_application_identity(application_id, discord_id):
    """본인이 신청하지 않았다고 응답"""

    return applications.update_one(
        {
            "_id": application_id,
            "discordId": str(discord_id),
            "status": "pending",
            "confirmationStatus": "awaiting_user",
        },
        {
            "$set": {
                "confirmationStatus": "not_owner",
                "confirmationRejectedAt": datetime.now(timezone.utc),
            },
        },
    )

# 역할 신청 처리


def claim_application():
    """본인 확인 및 관리자 승인이 완료된 신청 하나 가져오기"""

    return applications.find_one_and_update(
        {
            "status": "approved",
            "confirmationStatus": "confirmed",
            "botStatus": {
                "$nin": [
                    "processing",
                    "completed",
                    "failed",
                    "waiting_for_cleanup",
                ]
            },
        },
        {
            "$set": {
                "botStatus": "processing",
            }
        },
        return_document=ReturnDocument.AFTER,
    )


def complete_application(application_id):
    """역할 생성 및 지급 완료"""

    applications.update_one(
        {"_id": application_id},
        {
            "$set": {
                "botStatus": "completed",
            },
            "$unset": {
                "botError": "",
            },
        },
    )


def fail_application(application_id, error):
    """역할 처리 실패"""

    applications.update_one(
        {"_id": application_id},
        {
            "$set": {
                "botStatus": "failed",
                "botError": str(error),
            }
        },
    )



# 기존 역할 정리


def claim_cleanup_request():
    """대기 중인 역할 삭제 요청 하나 가져오기"""

    return cleanup_requests.find_one_and_update(
        {
            "status": "pending",
        },
        {
            "$set": {
                "status": "processing",
            }
        },
        sort=[("createdAt", 1)],
        return_document=ReturnDocument.AFTER,
    )


def complete_cleanup_request(request_id):
    """기존 역할 삭제 완료 처리"""

    request = cleanup_requests.find_one({
        "_id": request_id,
    })

    if not request:
        return

    # 정리 요청 완료 처리
    cleanup_requests.update_one(
        {
            "_id": request_id,
        },
        {
            "$set": {
                "status": "completed",
            },
            "$unset": {
                "error": "",
            },
        },
    )

    # 원본 신청서에 기존 역할 정리 완료 기록
    applications.update_one(
        {
            "_id": request["applicationId"],
            "discordRoleId": request["discordRoleId"],
        },
        {
            "$set": {
                "roleCleanupStatus": "completed",
                "roleCleanedAt": datetime.now(timezone.utc),
            },
        },
    )

    # 새 신청서의 정리 완료 개수 확인
    new_application_id = request.get("newApplicationId")

    if not new_application_id:
        return

    new_application = applications.find_one({
        "_id": new_application_id,
    })

    if not new_application:
        return

    expected_count = new_application.get(
        "expectedCleanupCount",
        0,
    )

    completed_count = cleanup_requests.count_documents({
        "newApplicationId": new_application_id,
        "status": "completed",
    })

    # 기존 역할 정리가 모두 끝나면 새 역할 처리 허용
    if completed_count >= expected_count and expected_count > 0:
        applications.update_one(
            {
                "_id": new_application_id,
                "botStatus": "waiting_for_cleanup",
            },
            {
                "$set": {
                    "botStatus": "pending",
                },
            },
        )


def fail_cleanup_request(request_id, error):
    """역할 삭제 실패"""

    cleanup_requests.update_one(
        {
            "_id": request_id,
        },
        {
            "$set": {
                "status": "failed",
                "error": str(error),
            },
        },
    )
