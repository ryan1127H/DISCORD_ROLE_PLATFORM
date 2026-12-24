
import { redirect } from "next/navigation";
import { getAdminSession } from "@/lib/admin-session";
import clientPromise from "@/lib/mongodb";
import ApplicationsTable from "./ApplicationsTable";

export const instant = false;

export interface Application {
  _id: string;
  discordName: string;
  discordId: string;
  roleName: string;
  previewNickname: string;
  roleStyle: "solid" | "gradient" | "holographic";
  roleColors: string[];
  roleIcon?: {
    url?: string;
  };
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export default async function ApplicationsPage() {
  const session = await getAdminSession();

  if (!session.isLoggedIn) {
    redirect("/admin/login");
  }

  const client = await clientPromise;
  const db = client.db(process.env.MONGODB_DB || "discord_roles");

  const applications = await db
    .collection("role_applications")
    .find({})
    .sort({ createdAt: -1 })
    .toArray();

  const serialized: Application[] = applications.map((item) => ({
    _id: item._id.toString(),
    discordName: item.discordName,
    discordId: item.discordId,
    roleName: item.roleName,
    previewNickname: item.previewNickname,
    roleStyle: item.roleStyle,
    roleColors: item.roleColors,
    roleIcon: item.roleIcon,
    status: item.status,
    createdAt: new Date(item.createdAt).toISOString(),
  }));

  return (
    <main className="min-h-screen bg-[#f7f8fc] p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <a
            href="/admin"
            className="text-sm text-gray-500 hover:text-gray-900"
          >
            ← 대시보드로 돌아가기
          </a>

          <h1 className="mt-4 text-3xl font-bold text-gray-900">
            역할 신청 관리
          </h1>

          <p className="mt-2 text-sm text-gray-500">
            접수된 역할 신청을 확인하고 관리해요
          </p>
        </div>

        <div className="fixed bottom-5 right-5 z-50">
          <img
            src="https://d2l1b145ht03q6.cloudfront.net/djmax/emoticon/Panto_1.webp"
            alt="행이"
            className="w-32 h-auto object-contain"
          />
        </div>

        <ApplicationsTable applications={serialized} />
      </div>
    </main>
  );
}
