
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import clientPromise from "@/lib/mongodb";
import Link from "next/link";

export const instant = false;

interface Application {
  _id: string;
  discordName: string;
  discordId: string;
  roleName: string;
  previewNickname: string;
  roleStyle: string;
  roleColors: string[];
  roleIcon?: {
    url?: string;
  };
  status: string;
  createdAt: Date;
}

const statusLabels: Record<string, string> = {
  pending: "대기 중",
  approved: "승인 완료",
  rejected: "거절됨",
};

export default async function AdminPage() {
  const session = await getAdminSession();

  if (!session.isLoggedIn) {
    redirect("/admin/login");
  }

  const client = await clientPromise;
  const db = client.db(
    process.env.MONGODB_DB || "discord_roles"
  );

  const applications = db.collection("role_applications");

  const [total, pending, approved, rejected, recentApplications] =
    await Promise.all([
      applications.countDocuments(),
      applications.countDocuments({ status: "pending" }),
      applications.countDocuments({ status: "approved" }),
      applications.countDocuments({ status: "rejected" }),
      applications
        .find()
        .sort({ createdAt: -1 })
        .limit(10)
        .toArray(),
    ]);

  const items = recentApplications as unknown as Application[];

  return (
    <main className="min-h-screen bg-gray-50 text-gray-900">
      <div className="flex min-h-screen">

        {/* 사이드바 */}
        <aside className="hidden w-64 shrink-0 border-r border-gray-200 bg-white p-6 md:block">
          <h1 className="text-xl font-bold tracking-tight">
            관리자
          </h1>

          <p className="mt-1 text-xs text-gray-400">
            Discord Role Management
          </p>

          <nav className="mt-10 space-y-2">
            <Link
              href="/admin"
              className="flex items-center rounded-xl bg-gray-900 px-4 py-3 text-sm font-semibold text-white"
            >
              대시보드
            </Link>

            <Link
              href="/admin/applications"
              className="flex items-center rounded-xl px-4 py-3 text-sm text-gray-600 transition hover:bg-gray-100"
            >
              역할 신청 관리
            </Link>
          </nav>

          <div className="absolute bottom-6">
            <p className="text-xs text-gray-400">
              Administrator
            </p>
          </div>
        </aside>

        {/* 메인 */}
        <section className="min-w-0 flex-1 p-6 md:p-10">
          <header className="mb-10 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">
                대시보드
              </h2>
              <p className="mt-2 text-sm text-gray-500">
                Discord 역할 신청 현황을 확인해 보세용
              </p>
            </div>

            <span className="rounded-full bg-gray-900 px-4 py-2 text-xs font-semibold text-white">
              ADMIN
            </span>
          </header>

          {/* 통계 */}
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              {
                label: "전체 신청",
                value: total,
              },
              {
                label: "대기 중",
                value: pending,
              },
              {
                label: "승인 완료",
                value: approved,
              },
              {
                label: "거절됨",
                value: rejected,
              },
            ].map((item) => (
              <div
                key={item.label}
                className="rounded-2xl border border-gray-200 bg-white p-6"
              >
                <p className="text-sm text-gray-500">
                  {item.label}
                </p>
                <p className="mt-3 text-3xl font-bold tabular-nums">
                  {item.value}
                </p>
              </div>
            ))}
          </div>

          {/* 최근 신청 */}
          <div className="mt-10 overflow-hidden rounded-2xl border border-gray-200 bg-white">
            <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
              <div>
                <h3 className="font-bold">
                  최근 역할 신청
                </h3>
                <p className="mt-1 text-xs text-gray-400">
                  최근 등록된 신청 10개
                </p>
              </div>

              <Link
                href="/admin/applications"
                className="text-sm font-semibold text-gray-600 hover:text-black"
              >
                전체 보기 →
              </Link>
            </div>

            {items.length === 0 ? (
              <div className="px-6 py-20 text-center">
                <p className="font-medium text-gray-500">
                  아직 신청 내역이 업서ㅓ
                </p>
                <p className="mt-2 text-sm text-gray-400">
                  새로운 역할 신청이 들어오면 여기에 표시이
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-gray-50 text-xs text-gray-500">
                    <tr>
                      <th className="px-6 py-4">역할</th>
                      <th className="px-6 py-4">신청자</th>
                      <th className="px-6 py-4">신청 날짜</th>
                      <th className="px-6 py-4">상태</th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-100">
                    {items.map((item) => (
                      <tr key={item._id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            {item.roleIcon?.url && (
                              <img
                                src={item.roleIcon.url}
                                alt=""
                                className="h-10 w-10 rounded-lg border border-gray-200 object-cover"
                              />
                            )}

                            <div>
                              <p className="font-semibold">
                                {item.roleName}
                              </p>
                              <p className="mt-1 text-xs text-gray-400">
                                {item.roleStyle}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-6 py-4">
                          <p className="font-medium">
                            {item.discordName}
                          </p>
                          <p className="mt-1 text-xs text-gray-400">
                            {item.discordId}
                          </p>
                        </td>

                        <td className="whitespace-nowrap px-6 py-4 text-gray-500">
                          {new Date(item.createdAt).toLocaleString("ko-KR")}
                        </td>

                        <td className="px-6 py-4">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-semibold ${
                              item.status === "pending"
                                ? "bg-amber-50 text-amber-700"
                                : item.status === "approved"
                                  ? "bg-green-50 text-green-700"
                                  : "bg-red-50 text-red-700"
                            }`}
                          >
                            {statusLabels[item.status] ?? item.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
