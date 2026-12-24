"use client";

import { useEffect, useState } from "react";

const MAX_FILE_SIZE = 1 * 1024 * 1024;

const presets = [
  "#8B5CF6",
  "#EC4899",
  "#3B82F6",
  "#22C55E",
  "#F59E0B",
  "#EF4444",
  "#06B6D4",
  "#FFFFFF",
];

const validImageTypes = ["image/jpeg", "image/png", "image/webp"];

const inputClass =
  "w-full rounded-2xl border border-[#e9e2f2] bg-white/80 px-4 py-3.5 text-sm text-[#51465f] placeholder:text-[#b7aabd] outline-none transition focus:border-[#c4a8ed] focus:bg-white focus:ring-4 focus:ring-[#e9ddfa]/70";

const labelClass = "mb-2.5 block text-sm font-semibold text-[#776783]";

export default function Home() {
  const [discordName, setDiscordName] = useState("");
  const [discordId, setDiscordId] = useState("");
  const [roleName, setRoleName] = useState("");
  const [previewNickname, setPreviewNickname] = useState("");
  const [roleStyle, setRoleStyle] = useState("solid");
  const [roleColors, setRoleColors] = useState(["#8B5CF6", "#EC4899"]);
  const [roleIcon, setRoleIcon] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [isDarkMode, setIsDarkMode] = useState(false);

  const toggleTheme = () => {
    setIsDarkMode((current) => {
      const next = !current;
      window.localStorage.setItem(
        "role-platform-theme",
        next ? "dark" : "light",
      );
      return next;
    });
  };

  useEffect(() => {
    setIsDarkMode(
      window.localStorage.getItem("role-platform-theme") === "dark",
    );
  }, []);

  useEffect(() => {
    if (!roleIcon) {
      setPreviewUrl("");
      return;
    }

    const url = URL.createObjectURL(roleIcon);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [roleIcon]);

  const updateColor = (index: number, color: string) => {
    setRoleColors((prev) => {
      const next = [...prev];
      next[index] = color;
      return next;
    });
  };

  const handleFileChange = (file: File | null) => {
    if (!file) return;

    if (!validImageTypes.includes(file.type)) {
      setMessage("JPG, PNG, WEBP 파일만 업로드할 수 있어.");
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setMessage("이미지 파일은 1MB 이하만 업로드할 수 있어요.");
      return;
    }

    setRoleIcon(file);
    setMessage("");
  };

  const previewBackground =
    roleStyle === "solid"
      ? roleColors[0]
      : roleStyle === "gradient"
        ? `linear-gradient(110deg, ${roleColors[0]}, ${roleColors[1]})`
        : "linear-gradient(90deg, #A8D8FF 0%, #C5B5FF 30%, #F2B5D5 60%, #FFF0D0 80%, #A8D8FF 100%)";

  const submitApplication = async () => {
    setMessage("");

    if (
      !discordName.trim() ||
      !discordId.trim() ||
      !roleName.trim() ||
      !previewNickname.trim()
    ) {
      setMessage("모든 필수 항목을 입력해 주세여ㅕㅕ");
      return;
    }

    if (!/^\d{17,20}$/.test(discordId.trim())) {
      setMessage("올바른 Discord 사용자 ID를 입력해 주세여");
      return;
    }

    if (!roleIcon) {
      setMessage("역할 아이콘 이미지를 첨부해 주세여");
      return;
    }

    setLoading(true);

    try {
      const formData = new FormData();
      formData.append("discordName", discordName.trim());
      formData.append("discordId", discordId.trim());
      formData.append("roleName", roleName.trim());
      formData.append("previewNickname", previewNickname.trim());
      formData.append("roleStyle", roleStyle);
      formData.append(
        "roleColors",
        JSON.stringify(roleStyle === "solid" ? [roleColors[0]] : roleColors),
      );
      formData.append("roleIcon", roleIcon);

      const response = await fetch("/api/applications", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message || "신청 중 오류가 발생했어. 다시 시도해 주세여",
        );
      }

      setMessage("신청이 완료댓어요 디스코드에서 본인 확인을 진행해 주세여!");
      setDiscordName("");
      setDiscordId("");
      setRoleName("");
      setPreviewNickname("");
      setRoleIcon(null);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "서버 오류가 발생했어요",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main
      data-theme={isDarkMode ? "dark" : "light"}
      className="relative min-h-screen overflow-hidden bg-[#fbf8ff] px-4 py-10 text-[#51465f] transition-colors duration-300 sm:px-6 sm:py-14"
    >
      <style jsx>{`
        main[data-theme="dark"] {
          background: #17131f !important;
          color: #eee6f4 !important;
        }
        main[data-theme="dark"] section {
          background: rgba(39, 32, 49, 0.92) !important;
          border-color: rgba(190, 163, 214, 0.16) !important;
          box-shadow: 0 18px 60px rgba(0, 0, 0, 0.22) !important;
        }
        main[data-theme="dark"] h1,
        main[data-theme="dark"] h2 {
          color: #f4eafa !important;
        }
        main[data-theme="dark"] p,
        main[data-theme="dark"] label,
        main[data-theme="dark"] footer {
          color: #b9a9c8 !important;
        }
        main[data-theme="dark"] input:not([type="color"]):not([type="file"]) {
          background: #211b2b !important;
          color: #f0e8f5 !important;
          border-color: #493b56 !important;
        }
        main[data-theme="dark"] input::placeholder {
          color: #8e7e9d !important;
        }
        main[data-theme="dark"]
          section
          [class*="bg-[#"]:not([data-preview-surface]) {
          background-color: #30263b !important;
        }
        main[data-theme="dark"] section [class*="text-[#"] {
          color: #cbbbd8 !important;
        }
        main[data-theme="dark"] section [class*="border-[#"] {
          border-color: #493b56 !important;
        }
        main[data-theme="dark"] section [data-preview-surface] {
          background: #313338 !important;
        }
      `}</style>

      <div className="pointer-events-none absolute -left-32 -top-28 h-80 w-80 rounded-full bg-[#f4dff0]/70 blur-3xl" />
      <div className="pointer-events-none absolute -right-32 top-48 h-96 w-96 rounded-full bg-[#e7e0ff]/80 blur-3xl" />
      <div className="pointer-events-none absolute bottom-0 left-1/3 h-72 w-72 rounded-full bg-[#ffe9ef]/70 blur-3xl" />

      <div className="relative mx-auto max-w-6xl">
        <header className="relative mb-10 text-center sm:mb-12">
          <div className="mb-5 flex justify-end">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                isDarkMode ? "라이트 모드로 전환" : "다크 모드로 전환"
              }
              aria-pressed={isDarkMode}
              className={`inline-flex items-center gap-2 rounded-full border px-4 py-2.5 text-xs font-bold shadow-sm transition hover:-translate-y-0.5 ${
                isDarkMode
                  ? "border-[#51445f] bg-[#2b2435] text-[#f2d9ed] hover:bg-[#382d45]"
                  : "border-white/90 bg-white/80 text-[#8d75a0] hover:bg-white"
              }`}
            >
              {isDarkMode ? "라이트 모드" : "다크 모드"}
            </button>
          </div>
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl border border-white bg-white/80 shadow-[0_8px_30px_rgba(185,151,218,0.18)]">
            <img
              src="/icons/ibukihug.png"
              alt="이부키"
              title="이붘이"
              className="h-9 w-9 object-contain"
            />
          </div>
          <p className="mb-3 text-[10px] font-bold tracking-[0.28em] text-[#b18acb] sm:text-xs">
            PARALLEL WORLD · DISCORD ROLE PLATFORM
          </p>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#574666] sm:text-4xl">
            커스텀 역할
          </h1>
          <p className="mt-3 text-sm leading-6 text-[#9b8ca6] sm:text-base">
            커스텀 역할 신청 !!
          </p>
          <div className="mx-auto mt-6 h-1 w-16 rounded-full bg-gradient-to-r from-[#f2bfd5] via-[#d8c3f5] to-[#b9d9f7]" />
        </header>

        <div className="grid gap-6 lg:grid-cols-[1.08fr_0.92fr] lg:gap-7">
          <section className="rounded-[28px] border border-white/90 bg-white/85 p-5 shadow-[0_18px_60px_rgba(153,125,180,0.10)] backdrop-blur-xl sm:p-8">
            <div className="mb-7 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#f4eafa] overflow-hidden">
                <img
                  src="/icons/firework.png"
                  alt="이불꼰노리"
                  title="이불꽃노리"
                  className="h-8 w-8 object-contain"
                />
              </div>
              <div>
                <h2 className="font-bold text-[#5c4b6c]">역할 커스터마이징</h2>
              </div>
            </div>

            <div className="space-y-6">
              <div>
                <label className={labelClass}>역할 이름</label>
                <input
                  value={roleName}
                  onChange={(e) => setRoleName(e.target.value)}
                  maxLength={100}
                  placeholder="예: 리안"
                  className={inputClass}
                />
              </div>

              <div>
                <label className={labelClass}>미리보기 닉네임</label>
                <input
                  value={previewNickname}
                  onChange={(e) => setPreviewNickname(e.target.value)}
                  maxLength={100}
                  placeholder="예: Sakura"
                  className={inputClass}
                />
                <p className="mt-2 text-xs text-[#b3a6bd]">
                  디코에서 쓰는 닉네임
                </p>
              </div>

              <div>
                <label className={labelClass}>역할 스타일</label>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: "solid", label: "단색" },
                    { id: "gradient", label: "그라데이션" },
                    { id: "holographic", label: "홀로그램" },
                  ].map((style) => (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setRoleStyle(style.id)}
                      className={`rounded-2xl border px-2 py-3 text-center transition ${
                        roleStyle === style.id
                          ? "border-[#c9afe9] bg-[#f7f0ff] text-[#8665a5] shadow-[0_5px_18px_rgba(186,153,219,0.15)]"
                          : "border-[#eee8f3] bg-white text-[#a99bb3] hover:border-[#ddcbed] hover:bg-[#fdfaff]"
                      }`}
                    >
                      <span className="block text-sm font-bold">
                        {style.label}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-3 flex items-center justify-between">
                  <label className={labelClass + " mb-0"}>역할 색상</label>
                  {roleStyle === "holographic" && (
                    <span className="rounded-full bg-[#f5eafa] px-3 py-1 text-[10px] font-semibold text-[#a17bb8]">
                      전용 홀로그램 색상
                    </span>
                  )}
                </div>
                {roleStyle !== "holographic" ? (
                  <>
                    <div className="mb-4 flex flex-wrap gap-2.5">
                      {presets.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() => updateColor(0, color)}
                          style={{ backgroundColor: color }}
                          className={`h-8 w-8 rounded-full border-2 transition hover:scale-110 ${
                            roleColors[0] === color
                              ? "border-[#8f75a6] ring-2 ring-[#e8d9f4] ring-offset-2"
                              : "border-white shadow-sm"
                          }`}
                          aria-label={`색상 ${color}`}
                        />
                      ))}
                    </div>
                    {[0, ...(roleStyle === "solid" ? [] : [1])].map((index) => (
                      <div
                        key={index}
                        className="mb-3 flex items-center gap-3 rounded-2xl border border-[#eee8f3] bg-[#fdfbff] p-3"
                      >
                        <input
                          type="color"
                          value={roleColors[index]}
                          onChange={(e) =>
                            updateColor(index, e.target.value.toUpperCase())
                          }
                          className="h-10 w-11 cursor-pointer rounded-xl border-0 bg-transparent p-0"
                          aria-label={`${index + 1}번째 색상 선택`}
                        />
                        <div className="min-w-0 flex-1">
                          <p className="mb-1 text-[10px] font-semibold text-[#a99bb3]">
                            {index === 0 ? "첫 번째 색상" : "두 번째 색상"}
                          </p>
                          <input
                            value={roleColors[index]}
                            onChange={(e) => {
                              const value = e.target.value.toUpperCase();
                              if (/^#[0-9A-F]{0,6}$/.test(value))
                                updateColor(index, value);
                            }}
                            onBlur={() => {
                              if (!/^#[0-9A-F]{6}$/.test(roleColors[index]))
                                updateColor(index, "#8B5CF6");
                            }}
                            maxLength={7}
                            placeholder="#8B5CF6"
                            className="w-full bg-transparent font-mono text-sm text-[#685876] outline-none"
                          />
                        </div>
                      </div>
                    ))}
                  </>
                ) : (
                  <div className="rounded-2xl border border-[#eee3f4] bg-gradient-to-r from-[#e6f5ff] via-[#f0e6ff] via-50% to-[#ffe8f1] p-4">
                    <p className="text-sm font-semibold text-[#88749a]">
                      홀로그램 스타일 미리보기(고정색이에용)
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className={labelClass}>역할 아이콘 이미지</label>
                <label className="group flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#e5d7ef] bg-[#fdfaff] px-5 py-7 text-center transition hover:border-[#c8a9e5] hover:bg-[#faf5ff]">
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt="역할 아이콘 미리보기"
                      className="h-20 w-20 rounded-2xl object-cover shadow-md"
                    />
                  ) : (
                    <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#f1e8fa] text-2xl text-[#ad8dc9] transition group-hover:scale-105">
                      ＋
                    </div>
                  )}
                  <span className="mt-3 max-w-full truncate text-sm font-semibold text-[#7c698b]">
                    {roleIcon ? roleIcon.name : "이미지 파일 선택하기"}
                  </span>
                  <span className="mt-1 text-xs text-[#b4a7bd]">
                    JPG · PNG · WEBP / 최대 1MB
                  </span>
                  <input
                    type="file"
                    accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      handleFileChange(e.target.files?.[0] || null);
                      e.target.value = "";
                    }}
                  />
                </label>
                {roleIcon && (
                  <button
                    type="button"
                    onClick={() => setRoleIcon(null)}
                    className="mt-3 text-xs font-semibold text-[#d18ca7] transition hover:text-[#bd668b]"
                  >
                    이미지 삭제
                  </button>
                )}
              </div>
            </div>
          </section>

          <div className="space-y-6">
            <section className="rounded-[28px] border border-white/90 bg-white/85 p-5 shadow-[0_18px_60px_rgba(153,125,180,0.10)] backdrop-blur-xl sm:p-7">
              <div className="mb-6 flex items-center gap-3">
                
                <div>
                  <h2 className="font-bold text-[#5c4b6c]">역할 미리보기</h2>
                </div>
              </div>

              <div className="rounded-2xl bg-[#f0eff3] p-5 sm:p-7">
                <div className="mb-4 flex items-center gap-2">
                  <div className="h-2 w-2 rounded-full bg-[#e7a8bf]" />
                  <div className="h-2 w-2 rounded-full bg-[#e9d29c]" />
                  <div className="h-2 w-2 rounded-full bg-[#b8d9c4]" />
                  <span className="ml-auto text-[10px] font-medium tracking-wide text-[#aaa4b0]">
                    미리보기
                  </span>
                </div>
                <div
                  data-preview-surface
                  className="flex min-h-28 items-center justify-center rounded-xl bg-[#313338] px-3 py-6"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="inline-block max-w-[190px] truncate text-xl font-bold"
                      style={{
                        color:
                          roleStyle === "solid" ? roleColors[0] : "transparent",
                        backgroundColor: "transparent",
                        backgroundImage:
                          roleStyle === "solid" ? "none" : previewBackground,
                        backgroundClip:
                          roleStyle === "solid" ? "border-box" : "text",
                        WebkitBackgroundClip:
                          roleStyle === "solid" ? "border-box" : "text",
                        WebkitTextFillColor:
                          roleStyle === "solid"
                            ? "currentColor"
                            : "transparent",
                      }}
                    >
                      {previewNickname || "미리보기 닉네임"}
                    </span>
                    {previewUrl && (
                      <img
                        src={previewUrl}
                        alt="역할 아이콘"
                        className="h-9 w-9 shrink-0 rounded-lg object-cover"
                      />
                    )}
                  </div>
                </div>
                <p className="mt-4 text-center text-xs leading-5 text-[#a69baa]">
                  실제 디스코드 화면과 차이가 있을 수 있어요
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between rounded-2xl bg-[#faf6ff] px-4 py-3">
                <span className="text-xs font-medium text-[#a08eae]">
                  신청할 역할
                </span>
                <span className="max-w-[65%] truncate text-sm font-bold text-[#806795]">
                  {roleName || "역할 이름"}
                </span>
              </div>
            </section>

            <section className="rounded-[28px] border border-white/90 bg-white/85 p-5 shadow-[0_18px_60px_rgba(153,125,180,0.10)] backdrop-blur-xl sm:p-7">
              <div className="mb-6 flex items-center gap-3">
                
                <div>
                  <h2 className="font-bold text-[#5c4b6c]">신청자 정보</h2>
                  <p className="mt-0.5 text-xs text-[#ad9fb7]">
                    디스코드 정보를 입력해 주세여
                  </p>
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <label className={labelClass}>디스코드 닉네임</label>
                  <input
                    value={discordName}
                    onChange={(e) => setDiscordName(e.target.value)}
                    maxLength={100}
                    placeholder="본인의 디스코드 닉네임"
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>디스코드 사용자 ID</label>
                  <input
                    value={discordId}
                    onChange={(e) => setDiscordId(e.target.value)}
                    placeholder="사용자 정보 → 사용자 ID 복사"
                    inputMode="numeric"
                    className={inputClass}
                  />
                  <p className="mt-2 text-xs leading-5 text-[#b3a6bd]">
                    디스코드 개발자 모드를 켠 뒤 사용자 ID를 복사해 입력해주세여
                  </p>
                </div>

                <button
                  type="button"
                  onClick={submitApplication}
                  disabled={loading}
                  className="w-full rounded-2xl bg-gradient-to-r from-[#e9b9d0] via-[#d6bce9] to-[#bfcaf0] px-5 py-4 text-sm font-extrabold text-white shadow-[0_9px_24px_rgba(202,166,218,0.28)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_28px_rgba(202,166,218,0.38)] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
                >
                  {loading ? "신청 중..." : "✿ 역할 신청하기 ✿"}
                </button>

                {message && (
                  <p
                    className="rounded-2xl border border-[#eee2f5] bg-[#fbf6ff] px-4 py-3 text-center text-sm leading-6 text-[#9575aa]"
                    role="status"
                  >
                    {message}
                  </p>
                )}
              </div>
            </section>
          </div>
        </div>

        <div className="fixed bottom-5 right-5 z-50">
          <img
            src="https://d2l1b145ht03q6.cloudfront.net/djmax/emoticon/Panto_1.webp"
            alt="행이"
            className="w-32 h-auto object-contain"
          />
        </div>

        <footer className="mt-10 text-center text-[10px] font-medium tracking-[0.16em] text-[#b8aabd]">
          DEVELOPER @hryan1127
        </footer>
      </div>
    </main>
  );
}
