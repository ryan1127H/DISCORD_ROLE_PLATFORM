
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { getAdminSession } from "@/lib/admin-session";
import clientPromise from "@/lib/mongodb";

export const instant = false;

interface RouteContext {
  params: Promise<{ id: string }>;
}

const ROLE_MANAGER_NAME = "discord-role-bot";

export async function PATCH(
  request: Request,
  { params }: RouteContext
) {
  try {
    // 관리자 인증
    const session = await getAdminSession();

    if (!session.isLoggedIn) {
      return NextResponse.json(
        { message: "관리자 로그인이 필요합니다" },
        { status: 401 }
      );
    }

    // 신청 ID 확인
    const { id } = await params;

    if (!ObjectId.isValid(id)) {
      return NextResponse.json(
        { message: "잘못된 신청 ID에여" },
        { status: 400 }
      );
    }

    // 요청 데이터 확인
    const body = await request.json();

    if (
      body.status !== "approved" &&
      body.status !== "rejected"
    ) {
      return NextResponse.json(
        { message: "올바르지 않은 처리 상태에여" },
        { status: 400 }
      );
    }

    // MongoDB 연결
    const client = await clientPromise;
    const db = client.db(
      process.env.MONGODB_DB || "discord_roles"
    );

    const applications = db.collection("role_applications");
    const cleanupRequests = db.collection("cleanup_requests");

    const applicationId = new ObjectId(id);

    // 대기 중인 신청만 처리
    const application = await applications.findOne({
      _id: applicationId,
      status: "pending",
    });

    if (!application) {
      return NextResponse.json(
        {
          message: "이미 처리됐거나 존재하지 않는 신청이에욤",
        },
        { status: 409 }
      );
    }

    // 승인 시 Discord 본인 확인 여부 검사
    if (
      body.status === "approved" &&
      application.confirmationStatus !== "confirmed"
    ) {
      return NextResponse.json(
        { message: "Discord 본인 확인이 완료되지 않았습니다" },
        { status: 409 }
      );
    }

    let oldRoles: {
      applicationId: ObjectId;
      discordRoleId: string;
    }[] = [];

    // 승인 시 기존 봇 관리 역할 검색
    if (body.status === "approved") {
      const previousApplications = await applications
        .find({
          discordId: application.discordId,
          _id: { $ne: applicationId },
          roleManagedBy: ROLE_MANAGER_NAME,
          roleCleanupStatus: { $ne: "completed" },
          discordRoleId: {
            $exists: true,
            $nin: ["", null],
          },
        })
        .toArray();

      const uniqueRoles = new Map<string, ObjectId>();

      for (const previous of previousApplications) {
        const roleId = String(
          previous.discordRoleId ?? ""
        ).trim();

        if (/^\d+$/.test(roleId)) {
          uniqueRoles.set(roleId, previous._id);
        }
      }

      oldRoles = Array.from(uniqueRoles.entries()).map(
        ([discordRoleId, oldApplicationId]) => ({
          applicationId: oldApplicationId,
          discordRoleId,
        })
      );
    }

    // 신청 상태 변경
    const updateFields: Record<string, unknown> = {
      status: body.status,
      processedAt: new Date(),
    };

    if (body.status === "approved") {
      updateFields.botStatus =
        oldRoles.length > 0
          ? "waiting_for_cleanup"
          : "pending";

      updateFields.expectedCleanupCount = oldRoles.length;
    }

    const result = await applications.updateOne(
      {
        _id: applicationId,
        status: "pending",
      },
      {
        $set: updateFields,
      }
    );

    if (result.modifiedCount === 0) {
      return NextResponse.json(
        {
          message: "이미 처리됐거나 존재하지 않는 신청이에욤",
        },
        { status: 409 }
      );
    }

    // 기존 역할 삭제 요청 등록
    if (oldRoles.length > 0) {
      await cleanupRequests.insertMany(
        oldRoles.map((oldRole) => ({
          ...oldRole,
          newApplicationId: applicationId,
          status: "pending",
          createdAt: new Date(),
        }))
      );
    }

    return NextResponse.json({
      success: true,
      status: body.status,
      cleanupCount: oldRoles.length,
    });

  } catch (error) {
    console.error("Application status update error:", error);

    return NextResponse.json(
      { message: "신청 처리 중 서버 오류가 발생햇서여" },
      { status: 500 }
    );
  }
}
