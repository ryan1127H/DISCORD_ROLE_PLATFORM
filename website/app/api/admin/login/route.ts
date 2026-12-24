import { NextResponse } from "next/server";
import argon2 from "argon2";
import { getAdminSession } from "@/lib/admin-session";

export async function POST(request: Request) {
  try {
    const { adminId, password } = await request.json();

    if (
      typeof adminId !== "string" ||
      typeof password !== "string" ||
      !adminId ||
      !password
    ) {
      return NextResponse.json(
        { message: "아이디와 비밀번호를 입력해 주세요" },
        { status: 400 }
      );
    }

    const savedId = process.env.ADMIN_ID;
    const savedHash = process.env.ADMIN_PASSWORD_HASH;

    if (!savedId || !savedHash) {
      return NextResponse.json(
        { message: "관리자 인증 설정이 누락됐어요" },
        { status: 500 }
      );
    }

    const isValidId = adminId === savedId;
    const isValidPassword = await argon2.verify(
      savedHash,
      password
    );

    if (!isValidId || !isValidPassword) {
      return NextResponse.json(
        { message: "아이디 또는 비밀번호가 올바르지 않아요" },
        { status: 401 }
      );
    }

    const session = await getAdminSession();

    session.isLoggedIn = true;
    await session.save();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Admin login error:", error);

    return NextResponse.json(
      { message: "로그인 처리 중 오류가 발생했어요" },
      { status: 500 }
    );
  }
}