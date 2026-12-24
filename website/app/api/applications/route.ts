
import { NextResponse } from "next/server";
import { ObjectId } from "mongodb";
import { Readable } from "stream";

import clientPromise from "@/lib/mongodb";
import cloudinary from "@/lib/cloudinary";

export const instant = false;

const MAX_FILE_SIZE = 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

const ALLOWED_STYLES = [
  "solid",
  "gradient",
  "holographic",
];

export async function POST(request: Request) {
  let uploadedPublicId: string | null = null;

  try {
    const formData = await request.formData();

    const discordName = String(
      formData.get("discordName") ?? ""
    ).trim();

    const discordId = String(
      formData.get("discordId") ?? ""
    ).trim();

    const roleName = String(
      formData.get("roleName") ?? ""
    ).trim();

    const previewNickname = String(
      formData.get("previewNickname") ?? ""
    ).trim();

    const roleStyle = String(
      formData.get("roleStyle") ?? ""
    );

    // 필수 입력값 검사
    if (
      !discordName ||
      !discordId ||
      !roleName ||
      !previewNickname ||
      !roleStyle
    ) {
      return NextResponse.json(
        { message: "모든 필수 항목을 입력해 주세요오" },
        { status: 400 }
      );
    }

    if (
      discordName.length > 100 ||
      roleName.length > 100 ||
      previewNickname.length > 100
    ) {
      return NextResponse.json(
        { message: "입력 가능한 글자 수를 초과했어요" },
        { status: 400 }
      );
    }

    // Discord ID 검사
    if (!/^\d{17,20}$/.test(discordId)) {
      return NextResponse.json(
        { message: "올바른 Discord 사용자 ID가 아니에여" },
        { status: 400 }
      );
    }

    // 역할 스타일 검사
    if (!ALLOWED_STYLES.includes(roleStyle)) {
      return NextResponse.json(
        { message: "지원하지 않는 역할 스타일이에용" },
        { status: 400 }
      );
    }

    // 역할 색상 검사
    let roleColors: string[];

    try {
      const parsed = JSON.parse(
        String(formData.get("roleColors") ?? "")
      );

      if (!Array.isArray(parsed)) {
        throw new Error("Invalid colors");
      }

      roleColors = parsed;
    } catch {
      return NextResponse.json(
        { message: "역할 색상 데이터가 올바르지 않아요" },
        { status: 400 }
      );
    }

    const expectedColorCount =
      roleStyle === "solid" ? 1 : 2;

    if (
      roleColors.length !== expectedColorCount ||
      !roleColors.every(
        (color) =>
          typeof color === "string" &&
          /^#[0-9a-fA-F]{6}$/.test(color)
      )
    ) {
      return NextResponse.json(
        { message: "역할 색상 설정이 올바르지 않아요" },
        { status: 400 }
      );
    }

    // 역할 아이콘 검사
    const roleIcon = formData.get("roleIcon");

    if (!(roleIcon instanceof File)) {
      return NextResponse.json(
        { message: "역할 아이콘 이미지를 첨부해 주세욤" },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.includes(roleIcon.type)) {
      return NextResponse.json(
        { message: "JPG, PNG, WEBP 이미지만 사용할 수 잇서여" },
        { status: 400 }
      );
    }

    if (
      roleIcon.size === 0 ||
      roleIcon.size > MAX_FILE_SIZE
    ) {
      return NextResponse.json(
        { message: "이미지는 최대 1MB까지 업로드할 수 잇서요" },
        { status: 400 }
      );
    }

    // MongoDB 연결
    const client = await clientPromise;
    const db = client.db(
      process.env.MONGODB_DB || "discord_roles"
    );

    const applications = db.collection("role_applications");

    // 기존 대기 중인 신청 확인
    const existingApplication = await applications.findOne({
      discordId,
      status: "pending",
    });

    if (existingApplication) {
      return NextResponse.json(
        {
          message: "이미 처리 대기 중인 신청이 잇서여",
        },
        { status: 409 }
      );
    }

    // Cloudinary 업로드
    const buffer = Buffer.from(
      await roleIcon.arrayBuffer()
    );

    const uploadResult = await new Promise<{
      public_id: string;
      secure_url: string;
    }>((resolve, reject) => {
      const uploadStream = cloudinary.uploader.upload_stream(
        {
          folder: "discord-role-platform",
          resource_type: "image",
          allowed_formats: ["jpg", "jpeg", "png", "webp"],
        },
        (error, result) => {
          if (error) {
            reject(error);
            return;
          }

          if (!result) {
            reject(new Error("Cloudinary upload failed"));
            return;
          }

          resolve({
            public_id: result.public_id,
            secure_url: result.secure_url,
          });
        }
      );

      Readable.from(buffer).pipe(uploadStream);
    });

    uploadedPublicId = uploadResult.public_id;

    // 신청 데이터 저장
    const application = {
      discordName,
      discordId,
      roleName,
      previewNickname,
      roleStyle,
      roleColors,

      roleIcon: {
        url: uploadResult.secure_url,
        publicId: uploadResult.public_id,
        contentType: roleIcon.type,
        fileName: roleIcon.name,
      },

      status: "pending",
      confirmationStatus: "waiting",

      createdAt: new Date(),
      processedAt: null,
    };

    const result = await applications.insertOne(application);

    uploadedPublicId = null;

    return NextResponse.json(
      {
        message: "역할 신청 완료!",
        applicationId: result.insertedId.toString(),
        imageUrl: uploadResult.secure_url,
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("Application API error:", error);

    // DB 저장 실패 등으로 남은 Cloudinary 이미지 정리
    if (uploadedPublicId) {
      try {
        await cloudinary.uploader.destroy(
          uploadedPublicId,
          { resource_type: "image" }
        );
      } catch (cleanupError) {
        console.error(
          "Cloudinary cleanup error:",
          cleanupError
        );
      }
    }

    return NextResponse.json(
      { message: "신청 처리 중 서버 오류가 발생햇서요" },
      { status: 500 }
    );
  }
}
