"use client";

import { useMemo, useState } from "react";
import type { Application } from "./page";

type StatusFilter = "all" | "pending" | "approved" | "rejected";

const statusLabels = {
  pending: "대기 중",
  approved: "승인됨",
  rejected: "거절됨",
};

const statusStyles = {
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
  rejected: "bg-red-50 text-red-700 border-red-200",
};

export default function ApplicationsTable({
  applications,
}: {
  applications: Application[];
}) {
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [search, setSearch] = useState("");

  const filteredApplications = useMemo(() => {
    const keyword = search.trim().toLowerCase();

    return applications.filter((application) => {
      const matchesFilter = filter === "all" || application.status === filter;

      const matchesSearch =
        !keyword ||
        application.discordName.toLowerCase().includes(keyword) ||
        application.discordId.includes(keyword) ||
        application.roleName.toLowerCase().includes(keyword) ||
        application.previewNickname.toLowerCase().includes(keyword);

      return matchesFilter && matchesSearch;
    });
  }, [applications, filter, search]);

  const counts = {
    all: applications.length,
    pending: applications.filter((item) => item.status === "pending").length,
    approved: applications.filter((item) => item.status === "approved").length,
    rejected: applications.filter((item) => item.status === "rejected").length,
  };

  return (
    <div className="space-y-6">
      {/* 상태별 통계 */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {(
          [
            ["all", "전체 신청"],
            ["pending", "대기 중"],
            ["approved", "승인됨"],
            ["rejected", "거절됨"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`rounded-2xl border p-5 text-left transition ${
              filter === key
                ? "border-indigo-400 bg-indigo-50"
                : "border-gray-200 bg-white hover:border-gray-300"
            }`}
          >
            <p className="text-sm text-gray-500">{label}</p>
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {counts[key]}
            </p>
          </button>
        ))}
      </div>

      {/* 검색 및 필터 */}
      <div className="flex flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 md:flex-row">
        <input
          type="text"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="디스코드 닉네임, ID, 역할 이름 검색"
          className="min-w-0 flex-1 rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-900 outline-none focus:border-indigo-400"
        />

        <select
          value={filter}
          onChange={(event) => setFilter(event.target.value as StatusFilter)}
          className="rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-700 outline-none"
        >
          <option value="all">전체 상태</option>
          <option value="pending">대기 중</option>
          <option value="approved">승인됨</option>
          <option value="rejected">거절됨</option>
        </select>
      </div>

      {/* 신청 목록 */}
      <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
        <div className="flex items-center justify-between border-b border-gray-100 px-6 py-5">
          <h2 className="font-bold text-gray-900">신청 목록</h2>
          <span className="text-sm text-gray-500">
            {filteredApplications.length}건
          </span>
        </div>

        {filteredApplications.length === 0 ? (
          <div className="px-6 py-20 text-center">
            <p className="font-medium text-gray-700">검색 결과가 없어.</p>
            <p className="mt-2 text-sm text-gray-400">
              검색어나 필터를 변경해 봐.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {filteredApplications.map((application) => (
              <a
                key={application._id}
                href={`/admin/applications/${application._id}`}
                className="flex flex-col gap-4 p-5 transition hover:bg-gray-50 md:flex-row md:items-center"
              >
                {/* 역할 아이콘 */}
                <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-gray-200 bg-gray-50">
                  {application.roleIcon?.url ? (
                    <img
                      src={application.roleIcon.url}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span className="text-xl text-gray-400">?</span>
                  )}
                </div>

                {/* 신청 정보 */}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-gray-900">
                      {application.roleName}
                    </h3>

                    <span
                      className={`rounded-full border px-2.5 py-1 text-xs font-medium ${
                        statusStyles[application.status]
                      }`}
                    >
                      {statusLabels[application.status]}
                    </span>
                  </div>

                  <p className="mt-1 text-sm text-gray-600">
                    {application.discordName}
                    <span className="mx-2 text-gray-300">·</span>
                    {application.discordId}
                  </p>

                  <p className="mt-1 text-xs text-gray-400">
                    미리보기 닉네임: {application.previewNickname}
                  </p>
                </div>

                {/* 색상 미리보기 */}
                <div className="flex items-center gap-2">
                  {(application.roleColors as string[]).map(
                    (color: string, index: number) => (
                      <div
                        key={`${color}-${index}`}
                        className="h-7 w-7 rounded-full border border-black/10"
                        style={{ backgroundColor: color }}
                        title={color}
                      />
                    ),
                  )}
                </div>

                {/* 신청 날짜 */}
                <div className="shrink-0 text-sm text-gray-400">
                  {new Date(application.createdAt).toLocaleDateString("ko-KR")}
                </div>

                <span className="hidden text-gray-400 md:block">→</span>
              </a>
            ))}
            
          </div>
        )}
      </div>
    </div>
  );
}
