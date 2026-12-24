import { redirect, notFound } from "next/navigation";
import { ObjectId } from "mongodb";

import { getAdminSession } from "@/lib/admin-session";
import clientPromise from "@/lib/mongodb";
import ApplicationActions from "./ApplicationActions";
import { connection } from "next/server";

export const instant = false;

interface Props {
  params: Promise<{ id: string }>;
}

const HOLOGRAPHIC_COLORS = ["#A9C9FF", "#FFBBEC", "#FFC3A0"];

export default async function ApplicationDetailPage({ params }: Props) {
  await connection();

  const session = await getAdminSession();

  if (!session.isLoggedIn) {
    redirect("/admin/login");
  }

  const { id } = await params;

  if (!ObjectId.isValid(id)) {
    notFound();
  }

  const client = await clientPromise;
  const db = client.db(process.env.MONGODB_DB || "discord_roles");

  const application = await db
    .collection("role_applications")
    .findOne({ _id: new ObjectId(id) });

  if (!application) {
    notFound();
  }

  const data = {
    _id: application._id.toString(),
    discordName: application.discordName,
    discordId: application.discordId,
    roleName: application.roleName,
    previewNickname: application.previewNickname,
    roleStyle: application.roleStyle,
    roleColors: application.roleColors ?? [],
    roleIcon: application.roleIcon ?? null,
    status: application.status,
    confirmationStatus: application.confirmationStatus ?? "waiting",
    createdAt: new Date(application.createdAt).toISOString(),
  };

  const statusLabels: Record<string, string> = {
    pending: "대기 중",
    approved: "승인됨",
    rejected: "거절됨",
  };

  const styleLabels: Record<string, string> = {
    solid: "단색",
    gradient: "그라데이션",
    holographic: "홀로그램",
  };

  const colors = data.roleColors.filter(
    (color: unknown): color is string =>
      typeof color === "string" && /^#[0-9a-fA-F]{6}$/.test(color),
  );

  const previewBackground =
    data.roleStyle === "gradient" && colors.length >= 2
      ? `linear-gradient(90deg, ${colors[0]}, ${colors[1]})`
      : data.roleStyle === "holographic"
        ? `linear-gradient(110deg, ${HOLOGRAPHIC_COLORS.join(", ")})`
        : (colors[0] ?? "#99AAB5");

  const roleTextStyle =
    data.roleStyle === "solid"
      ? {
          color: colors[0] ?? "#99AAB5",
        }
      : {
          backgroundImage: previewBackground,
          backgroundClip: "text" as const,
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        };

  return (
    <main className="min-h-screen bg-[#f7f8fc] p-6 md:p-10">
      <div className="mx-auto max-w-4xl">
        <a
          href="/admin/applications"
          className="text-sm text-gray-500 hover:text-gray-900"
        >
          ← 신청 목록으로
        </a>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">신청 상세 정보</h1>
            <p className="mt-2 text-sm text-gray-500">
              신청 내용을 확인하고 처리할 수 있어.
            </p>
          </div>

          <span className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-700">
            {statusLabels[data.status] ?? data.status}
          </span>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="font-bold text-gray-900">신청자 정보</h2>

            <div className="mt-5 space-y-5">
              <div>
                <p className="text-xs text-gray-400">디스코드 닉네임</p>
                <p className="mt-1 font-medium text-gray-900">
                  {data.discordName}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-400">디스코드 ID</p>
                <p className="mt-1 break-all font-medium text-gray-900">
                  {data.discordId}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-400">미리보기 닉네임</p>
                <p className="mt-1 font-medium text-gray-900">
                  {data.previewNickname}
                </p>
              </div>

              <div>
                <p className="text-xs text-gray-400">신청 날짜</p>
                <p className="mt-1 font-medium text-gray-900">
                  {new Date(data.createdAt).toLocaleString("ko-KR")}
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-6">
            <h2 className="font-bold text-gray-900">역할 미리보기</h2>

            {/* Discord 스타일 미리보기 */}
            <div className="mt-5 rounded-xl border border-gray-200 bg-[#313338] p-5">
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#232428]">
                  {data.roleIcon?.url ? (
                    <img
                      src={data.roleIcon.url}
                      alt="역할 아이콘"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xl text-gray-400">?</span>
                  )}
                </div>

                <div className="min-w-0">
                  <p className="text-xs text-gray-400">
                    {data.previewNickname || "미리보기 닉네임"}
                  </p>

                  <p
                    className="mt-1 break-words text-lg font-bold"
                    style={roleTextStyle}
                  >
                    {data.roleName}
                  </p>
                </div>
              </div>

              <div
                className="mt-5 h-3 w-full rounded-full"
                style={{
                  background: previewBackground,
                }}
              />

              <p className="mt-3 text-xs text-gray-400">
                Discord 역할 스타일 미리보기
              </p>
            </div>

            <div className="mt-6">
              <p className="text-sm font-medium text-gray-700">역할 스타일</p>
              <p className="mt-2 text-sm text-gray-500">
                {styleLabels[data.roleStyle] ?? data.roleStyle}
              </p>
            </div>

            <div className="mt-5">
              <p className="text-sm font-medium text-gray-700">
                {data.roleStyle === "holographic"
                  ? "홀로그램 고정 색상"
                  : "신청 색상"}
              </p>

              <div className="mt-3 flex flex-wrap gap-3">
                {(data.roleStyle === "holographic"
                  ? HOLOGRAPHIC_COLORS
                  : colors
                ).map((color: string, index: number) => (
                  <div key={`${color}-${index}`} className="text-center">
                    <div
                      className="h-12 w-12 rounded-xl border border-black/10"
                      style={{ backgroundColor: color }}
                    />
                    <p className="mt-1 text-xs text-gray-500">{color}</p>
                  </div>
                ))}

                {data.roleStyle !== "holographic" && colors.length === 0 && (
                  <p className="text-sm text-gray-400">등록된 색상이 없어.</p>
                )}
              </div>
            </div>
          </section>
        </div>

        <div className="mt-6">
          <ApplicationActions
            id={data._id}
            status={data.status}
            confirmationStatus={data.confirmationStatus}
          />
        </div>
      </div>
    </main>
  );
}
