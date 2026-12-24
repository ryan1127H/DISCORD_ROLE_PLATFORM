
import os
from pathlib import Path

import discord
from bson import ObjectId
from discord.ext import tasks
from dotenv import load_dotenv

from database.mongodb import (
    check_connection,
    claim_confirmation_application,
    complete_confirmation,
    fail_confirmation,
    confirm_application_identity,
    reject_application_identity,
    applications,
    claim_application,
    complete_application,
    fail_application,
    claim_cleanup_request,
    complete_cleanup_request,
    fail_cleanup_request,
)

from services.role_manager import (
    process_application,
    delete_managed_role,
)


BOT_DIR = Path(__file__).resolve().parent
load_dotenv(BOT_DIR / ".env")

TOKEN = os.getenv("DISCORD_TOKEN")
GUILD_ID = os.getenv("GUILD_ID")
CONFIRM_CHANNEL_ID = os.getenv("APPLICATION_CONFIRM_CHANNEL_ID")

if not TOKEN:
    raise RuntimeError("DISCORD_TOKEN이 설정되지 안앗서")

if not GUILD_ID or not GUILD_ID.isdigit():
    raise RuntimeError("GUILD_ID가 올바르게 설정되지 안앗서")

if not CONFIRM_CHANNEL_ID or not CONFIRM_CHANNEL_ID.isdigit():
    raise RuntimeError("APPLICATION_CONFIRM_CHANNEL_ID가 설정되지 안앗서")


intents = discord.Intents.default()
intents.guilds = True
intents.members = True

bot = discord.Client(intents=intents)


# 본인 확인 버튼

class ConfirmationView(discord.ui.View):
    def __init__(self, application_id: str, disabled: bool = False):
        super().__init__(timeout=None)

        self.add_item(
            discord.ui.Button(
                label="본인 신청 맞으면",
                style=discord.ButtonStyle.success,
                custom_id=f"identity_confirm:{application_id}",
                disabled=disabled,
            )
        )

        self.add_item(
            discord.ui.Button(
                label="아니면",
                style=discord.ButtonStyle.danger,
                custom_id=f"identity_reject:{application_id}",
                disabled=disabled,
            )
        )


# 본인 확인 스레드 생성

async def create_confirmation_thread(
    guild: discord.Guild,
    application: dict,
):
    application_id = str(application["_id"])
    discord_id = str(application.get("discordId", "")).strip()

    if not discord_id.isdigit():
        raise ValueError("신청자의 Discord ID가 올바르지 않아용")

    channel = guild.get_channel(int(CONFIRM_CHANNEL_ID))

    if channel is None:
        channel = await bot.fetch_channel(int(CONFIRM_CHANNEL_ID))

    if not isinstance(channel, discord.TextChannel):
        raise TypeError("본인 확인 채널은 일반 텍스트 채널이어야 해용")

    member = guild.get_member(int(discord_id))

    if member is None:
        member = await guild.fetch_member(int(discord_id))

    role_name = str(application.get("roleName", "이름 없음"))
    style = str(application.get("roleStyle", "solid"))

    style_names = {
        "solid": "단색",
        "gradient": "그라데이션",
        "holographic": "홀로그램",
    }

    colors = application.get("roleColors", [])

    embed = discord.Embed(
        title="역할 신청 본인 확인",
        description=(
            f"{member.mention}\n\n"
            "아래 신청 내용이 본인이 직접 신청한 내용이 맞는지 확인해주세용 !!"
        ),
        color=discord.Color.blurple(),
    )

    embed.add_field(
        name="역할 이름",
        value=role_name,
        inline=True,
    )

    embed.add_field(
        name="미리보기 닉네임",
        value=str(application.get("previewNickname") or "없음"),
        inline=True,
    )

    embed.add_field(
        name="신청 스타일",
        value=style_names.get(style, style),
        inline=True,
    )

    embed.add_field(
        name="신청 색상",
        value=", ".join(map(str, colors)) if colors else "기본 색상",
        inline=False,
    )

    embed.add_field(
        name="신청자",
        value=f"{member} (`{discord_id}`)",
        inline=False,
    )

    embed.set_footer(
        text="본인 확인 해주세용 !"
    )

    thread = await channel.create_thread(
        name=f"역할 신청 확인 - {role_name}"[:100],
        type=discord.ChannelType.private_thread,
        invitable=False,
        auto_archive_duration=1440,
        reason=f"역할 신청 본인 확인: {application_id}",
    )

    try:
        await thread.add_user(member)

        confirmation_message = await thread.send(
            embed=embed,
            view=ConfirmationView(application_id),
        )

        complete_confirmation(
            application["_id"],
            thread.id,
            confirmation_message.id,
        )

        print(
            f"[Confirmation] 확인 스레드 생성 완료: "
            f"{member} / {thread.id}"
        )

    except Exception:
        await thread.delete(
            reason="본인 확인 스레드 생성 실패"
        )
        raise


# 본인 확인 상호작용

@bot.event
async def on_interaction(interaction: discord.Interaction):
    data = interaction.data

    if not isinstance(data, dict):
        return

    custom_id = data.get("custom_id")

    if not isinstance(custom_id, str):
        return

    if not custom_id.startswith(
        ("identity_confirm:", "identity_reject:")
    ):
        return

    action, application_id = custom_id.split(":", 1)

    if not ObjectId.is_valid(application_id):
        await interaction.response.send_message(
            "잘못된 신청 정보에욤...",
            ephemeral=True,
        )
        return

    if interaction.guild_id != int(GUILD_ID):
        await interaction.response.send_message(
            "올바른 서버에서만 사용할 수 잇서용",
            ephemeral=True,
        )
        return

    application = applications.find_one({
        "_id": ObjectId(application_id),
    })

    if application is None:
        await interaction.response.send_message(
            "신청 정보를 찾을 수 업서용..",
            ephemeral=True,
        )
        return

    # 신청자 본인인지 확인
    if str(interaction.user.id) != str(application.get("discordId")):
        await interaction.response.send_message(
            "이 신청은 신청자 본인만 확인할 수 있서여",
            ephemeral=True,
        )
        return

    # 해당 신청의 비공개 스레드인지 확인
    if str(interaction.channel_id) != str(
        application.get("confirmationThreadId")
    ):
        await interaction.response.send_message(
            "이 신청의 확인 스레드에서만 응답할 수 잇서여",
            ephemeral=True,
        )
        return

    if action == "identity_confirm":
        result = confirm_application_identity(
            ObjectId(application_id),
            interaction.user.id,
        )

        if result.modified_count == 0:
            await interaction.response.send_message(
                "이미 처리됐거나 확인 대기 상태가 아니에여",
                ephemeral=True,
            )
            return

        await interaction.response.send_message(
            "본인 확인 완료! 관리자 최종 승인을 기다려 주세여",
            ephemeral=True,
        )

        if interaction.message:
            await interaction.message.edit(
                view=ConfirmationView(
                    application_id,
                    disabled=True,
                )
            )

        await interaction.channel.send(
            "본인 확인 완료! 관리자 최종 승인을 기다려 주세여"
        )

        print(
            f"[Confirmation] 본인 확인 완료: "
            f"{application_id}"
        )

    elif action == "identity_reject":
        result = reject_application_identity(
            ObjectId(application_id),
            interaction.user.id,
        )

        if result.modified_count == 0:
            await interaction.response.send_message(
                "이미 처리됐거나 확인 대기 상태가 아니에여",
                ephemeral=True,
            )
            return

        await interaction.response.send_message(
            "처리 완료 햇서여",
            ephemeral=True,
        )

        if interaction.message:
            await interaction.message.edit(
                view=ConfirmationView(
                    application_id,
                    disabled=True,
                )
            )

        await interaction.channel.send(
            "관리자 확인 필요"
        )

        print(
            f"[Confirmation] 본인 신청 아님 응답: "
            f"{application_id}"
        )


# 작업 감시

@tasks.loop(seconds=10)
async def application_worker():

    guild = bot.get_guild(int(GUILD_ID))

    if guild is None:
        print("[Worker] 대상 서버를 찾을 수 업서")
        return

    # 1. 기존 역할 정리
    cleanup_request = None

    try:
        cleanup_request = claim_cleanup_request()

        if cleanup_request is not None:
            request_id = cleanup_request["_id"]

            print(
                f"[Worker] 기존 역할 정리 시작: "
                f"{cleanup_request.get('discordRoleId')}"
            )

            await delete_managed_role(guild, cleanup_request)

            complete_cleanup_request(request_id)

            print("[Worker] 기존 역할 정리 완료")
            return

    except Exception as error:
        print(f"[Worker] 기존 역할 정리 실패: {error}")

        if cleanup_request is not None:
            fail_cleanup_request(
                cleanup_request["_id"],
                str(error),
            )

        return

    # 2. 본인 확인 요청 생성
    confirmation_application = None

    try:
        confirmation_application = claim_confirmation_application()

        if confirmation_application is not None:
            await create_confirmation_thread(
                guild,
                confirmation_application,
            )
            return

    except Exception as error:
        print(f"[Worker] 본인 확인 생성 실패: {error}")

        if confirmation_application is not None:
            fail_confirmation(
                confirmation_application["_id"],
                str(error),
            )

        return

    # 3. 본인 확인 및 관리자 승인 완료된 신청 처리
    application = None

    try:
        application = claim_application()

        if application is None:
            return

        print(
            f"[Worker] 승인 신청 발견: "
            f"{application.get('roleName')}"
        )

        role = await process_application(guild, application)

        complete_application(application["_id"])

        # 역할 부여 완료 메시지 전송
        try:
            thread_id = application.get("confirmationThreadId")
            message_id = application.get("confirmationMessageId")

            if thread_id and message_id:
                thread = guild.get_thread(int(thread_id))

                if thread is None:
                    thread = await guild.fetch_channel(int(thread_id))

                original_message = await thread.fetch_message(
                    int(message_id)
                )

                await thread.send(
                    content=(
                        f"<@{application['discordId']}> "
                        f"신청한 역할 **{application.get('roleName')}**이 "
                        f"정상적으로 부여 됏서요!\n"
                        f"서버에서 역할을 확인해 주세여 !"
                    ),
                    reference=original_message,
                    mention_author=False,
                )

                print("[Worker] 역할 부여 완료 메시지 전송 성공")

        except Exception as message_error:
            print(
                f"[Worker] 완료 메시지 전송 실패: {message_error}"
            )

        print(
            f"[Worker] 처리 완료: "
            f"{application.get('roleName')} "
            f"(Role ID: {role.id})"
        )

    except Exception as error:
        print(f"[Worker] 신청 처리 실패: {error}")

        if application is not None:
            fail_application(
                application["_id"],
                str(error),
            )


@application_worker.before_loop
async def before_application_worker():
    await bot.wait_until_ready()


@bot.event
async def on_ready():
    print("--------------------------------")
    print(f"봇 로그인 성공: {bot.user}")
    print(f"대상 서버 ID: {GUILD_ID}")
    print("본인 확인 및 역할 관리 감시 시작")
    print("--------------------------------")

    if not application_worker.is_running():
        application_worker.start()


def main():
    print("[Startup] MongoDB 연결 확인 중...")

    if not check_connection():
        raise RuntimeError("MongoDB 연결에 실패...")

    print("[Startup] MongoDB 연결 성공")
    print("[Startup] Discord 봇 실행 중...")

    bot.run(TOKEN)


if __name__ == "__main__":
    main()
