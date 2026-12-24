
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function ApplicationActions({
  id,
  status,
  confirmationStatus,
}: {
  id: string;
  status: string;
  confirmationStatus: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const isConfirmed = confirmationStatus === "confirmed";

  const confirmationLabels: Record<string, string> = {
    waiting: "확인 대기 중",
    processing: "확인 요청 생성 중",
    awaiting_user: "디스코드 응답 대기 중",
    confirmed: "본인 확인 완료",
    not_owner: "본인 신청이 아님",
    failed: "확인 요청 실패",
  };

  async function updateStatus(nextStatus: "approved" | "rejected") {
    const actionName = nextStatus === "approved" ? "승인" : "거절";

    if (!window.confirm(`이 신청을 ${actionName} 처리하시겠습니까?`)) {
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`/api/admin/applications/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: nextStatus }),
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "처리에 실패했어요.");
      }

      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "오류가 발생했어요."
      );
    } finally {
      setLoading(false);
    }
  }

  if (status !== "pending") {
    return (
      <div className="rounded-xl border border-gray-200 bg-white p-5">
        <p className="text-sm text-gray-500">
          이미 처리된 신청입니다. 중복으로 처리할 수 없습니당.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-6">
      <h2 className="font-bold text-gray-900">신청 처리</h2>

      <div className="mt-5 rounded-xl border border-gray-200 p-4">
        <p className="text-sm font-semibold text-gray-700">
          디스코드 본인 확인 상태
        </p>

        <p
          className={`mt-2 text-sm font-bold ${
            isConfirmed
              ? "text-emerald-600"
              : confirmationStatus === "not_owner"
                ? "text-red-600"
                : "text-amber-600"
          }`}
        >
          {confirmationLabels[confirmationStatus] ??
            confirmationStatus}
        </p>

        <p className="mt-2 text-xs text-gray-500">
          {isConfirmed
            ? "신청자가 디스코드에서 본인 신청을 확인했어요."
            : "본인 확인이 완료되어야 승인할 수 있어요."}
        </p>
      </div>

      {error && (
        <p className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-600">
          {error}
        </p>
      )}

      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          disabled={loading || !isConfirmed}
          onClick={() => updateStatus("approved")}
          className="flex-1 rounded-xl bg-emerald-600 px-5 py-3 font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          {loading ? "처리 중..." : "신청 승인"}
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => updateStatus("rejected")}
          className="flex-1 rounded-xl bg-red-600 px-5 py-3 font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "처리 중..." : "신청 거절"}
        </button>
      </div>
    </div>
  );
}
