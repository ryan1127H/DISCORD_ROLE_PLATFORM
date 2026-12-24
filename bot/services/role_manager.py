
import aiohttp
import discord

from database.mongodb import applications


ROLE_MANAGER_NAME = "discord-role-bot"
TARGET_ROLE_ID = 1532034783683678330


async def download_role_icon(url: str) -> bytes:
    """Cloudinary에서 역할 아이콘 이미지 다운로드"""

    timeout = aiohttp.ClientTimeout(total=15)

    async with aiohttp.ClientSession(timeout=timeout) as session:
        async with session.get(url) as response:
            response.raise_for_status()

            image_data = await response.read()

            if len(image_data) > 256 * 1024:
                raise ValueError("역할 아이콘은 1MB 이하로 올려주세용 !")

            return image_data


def get_role_color_options(application: dict) -> dict:
    """신청한 역할 스타일에 맞는 Discord 색상 옵션 반환"""

    style = application.get("roleStyle", "solid")
    colors = application.get("roleColors", [])

    if style == "solid":
        if not colors:
            raise ValueError("역할 색상 지정해주세용 !")

        primary = discord.Colour.from_str(str(colors[0]).strip())

        return {"colour": primary}

    if style == "gradient":
        if "ENHANCED_ROLE_COLORS" not in application.get("_guildFeatures", []):
            raise ValueError("이 서버는 그라데이션 역할을 지원하지 않고 잇어용 !.")

        if len(colors) < 2:
            raise ValueError("색상 2개 골라이이이ㅣ이")

        primary = discord.Colour.from_str(str(colors[0]).strip())
        secondary = discord.Colour.from_str(str(colors[1]).strip())

        return {
            "colour": primary,
            "secondary_colour": secondary,
        }

    if style == "holographic":
        if "ENHANCED_ROLE_COLORS" not in application.get("_guildFeatures", []):
            raise ValueError("이 서버는 홀로그램 역할을 지원하지 않고 잇어용 !")

        return {
            "colour": 11127295,
            "secondary_colour": 16759788,
            "tertiary_colour": 16761760,
        }

    raise ValueError(f"지원하지 않는 역할 스타일이야ㅑㅁ: {style}")



async def move_role_above_target(
    guild: discord.Guild,
    role: discord.Role,
) -> None:
    """기준 역할 바로 위로 역할 이동"""

    roles = await guild.fetch_roles()

    target_role = next(
        (r for r in roles if r.id == TARGET_ROLE_ID),
        None,
    )

    current_role = next(
        (r for r in roles if r.id == role.id),
        None,
    )

    if target_role is None or current_role is None:
        raise ValueError("기준 역할 또는 이동할 역할을 찾을 수 업서용")

    me = guild.me

    if me is None:
        me = await guild.fetch_member(guild._state.self_id)

    if me.top_role <= target_role:
        raise PermissionError(
            "봇의 최고 역할이 기준 역할보다 높아야 해여ㅕ"
        )

    if me.top_role <= current_role:
        raise PermissionError(
            "봇의 최고 역할이 이동할 역할보다 높아야 해여ㅕ"
        )

    print(f"[Role Debug] 기준 역할: {target_role.name}")
    print(f"[Role Debug] 기준 위치: {target_role.position}")
    print(f"[Role Debug] 대상 역할: {current_role.name}")
    print(f"[Role Debug] 이동 전 위치: {current_role.position}")

    # 기준 역할 바로 위에 배치
    await guild.edit_role_positions(
        positions={
            current_role: target_role.position + 1,
        },
        reason="신청 역할을 기준 역할 바로 위에 배치",
    )

    # 변경 결과 재조회
    updated_roles = await guild.fetch_roles()

    updated_target = next(
        r for r in updated_roles if r.id == TARGET_ROLE_ID
    )

    updated_role = next(
        r for r in updated_roles if r.id == role.id
    )

    print(f"[Role Debug] 이동 후 위치: {updated_role.position}")
    print(f"[Role Debug] 기준 역할 위치: {updated_target.position}")

    if updated_role.position != updated_target.position + 1:
        raise RuntimeError(
            "역할 위치 변경이 실제로 적용되지 안앗서용"
        )

    print("[Role Manager] 실제 역할 위치 변경 확인 완료")


async def create_or_get_role(
    guild: discord.Guild,
    application: dict,
) -> discord.Role:
    """역할 생성 또는 기존에 생성한 역할 가져오기ㅣㅣ"""

    application_id = application["_id"]
    role_name = str(application.get("roleName", "")).strip()

    if not role_name:
        raise ValueError("역할 이름이 비어 잇서용")

    if len(role_name) > 100:
        raise ValueError("역할 이름은 100자 이하여야 해여ㅕ")

    target_role = guild.get_role(TARGET_ROLE_ID)

    if target_role is None:
        raise ValueError(
            f"기준 역할을 찾을 수 업서: {TARGET_ROLE_ID}"
        )

    saved_role_id = application.get("discordRoleId")

    if saved_role_id:
        existing_role = guild.get_role(int(saved_role_id))

        if existing_role:
            await move_role_above_target(guild, existing_role)
            return existing_role

    color_options = get_role_color_options({
        **application,
        "_guildFeatures": list(guild.features),
    })

    role = await guild.create_role(
        name=role_name,
        **color_options,
        mentionable=False,
        hoist=False,
        reason=f"역할 신청 승인: {application.get('discordId')}",
    )

    # 역할 ID와 봇 소유권을 함께 기록
    result = applications.update_one(
        {"_id": application_id},
        {
            "$set": {
                "discordRoleId": str(role.id),
                "roleManagedBy": ROLE_MANAGER_NAME,
            }
        },
    )

    if result.matched_count == 0:
        await role.delete(reason="역할 소유권 DB 기록 실패")
        raise RuntimeError("역할 소유권을 MongoDB에 기록하지 못햇서,,,")

    # 기준 역할 바로 위로 이동
    await move_role_above_target(guild, role)

    return role


async def delete_managed_role(
    guild: discord.Guild,
    cleanup_request: dict,
) -> None:
    """봇이 소유한 역할만 삭제"""

    application_id = cleanup_request.get("applicationId")
    role_id = str(cleanup_request.get("discordRoleId", "")).strip()
    request_guild_id = str(cleanup_request.get("guildId", "")).strip()

    if not application_id:
        raise ValueError("정리 요청에 applicationId가 업서")

    if not role_id.isdigit():
        raise ValueError("정리 요청의 역할 ID가 올바르지 않아용")

    if request_guild_id and request_guild_id != str(guild.id):
        raise ValueError("정리 요청의 서버 ID가 현재 서버와 일치하지 않아용")

    old_application = applications.find_one({
        "_id": application_id,
        "discordRoleId": role_id,
        "roleManagedBy": ROLE_MANAGER_NAME,
    })

    if old_application is None:
        raise PermissionError(
            "봇 소유권을 확인할 수 업서서 역할 삭제를 중단햇서용"
        )

    role = guild.get_role(int(role_id))

    if role is None:
        print(f"[Role Manager] 이미 삭제된 역할: {role_id}")
        return

    await role.delete(
        reason=f"새 역할 신청으로 인한 기존 봇 관리 역할 정리: {role_id}"
    )

    print(f"[Role Manager] 기존 역할 삭제 완료: {role.name} ({role.id})")


async def apply_role_icon(
    role: discord.Role,
    application: dict,
) -> str | None:
    """신청한 이미지로 Discord 역할 아이콘 설정"""

    role_icon = application.get("roleIcon")

    if not isinstance(role_icon, dict):
        return None

    icon_url = role_icon.get("url")

    if not icon_url:
        return None

    try:
        image_data = await download_role_icon(icon_url)

        await role.edit(
            display_icon=image_data,
            reason="역할 신청에 등록된 아이콘 적용",
        )

        return None

    except Exception as error:
        warning = f"역할 아이콘 적용 실패: {error}"
        print(f"[Role Manager] {warning}")
        return warning


async def process_application(
    guild: discord.Guild,
    application: dict,
) -> discord.Role:
    """신청 승인 후 역할 생성 및 신청자에게 지급"""

    discord_id = str(application.get("discordId", "")).strip()

    if not discord_id.isdigit():
        raise ValueError("올바르지 않은 Discord ID이이ㅣㅣㅣ")

    member = guild.get_member(int(discord_id))

    if member is None:
        try:
            member = await guild.fetch_member(int(discord_id))
        except discord.NotFound:
            raise ValueError("신청자가 해당 디스코드 서버에 업서용..")

    role = await create_or_get_role(guild, application)

    warning = await apply_role_icon(role, application)

    if role not in member.roles:
        await member.add_roles(
            role,
            reason="디스코드 역할 신청 승인",
        )

    applications.update_one(
        {"_id": application["_id"]},
        {
            "$set": {
                "botWarning": warning,
            }
        },
    )

    print(
        f"[Role Manager] 역할 지급 완료: "
        f"{member} → {role.name}"
    )

    return role
