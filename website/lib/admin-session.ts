import "server-only";
import { cookies } from "next/headers";
import { getIronSession, type SessionOptions } from "iron-session";

export interface AdminSession {
  isLoggedIn: boolean;
}

const password = process.env.SESSION_SECRET;

if (!password || password.length < 32) {
  throw new Error("SESSION_SECRET이 설정되지 않았거나 너무 짧습니다.");
}

const sessionOptions: SessionOptions = {
  cookieName: "admin_session",
  password,
  cookieOptions: {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 8,
  },
};

export async function getAdminSession() {
  return getIronSession<AdminSession>(
    await cookies(),
    sessionOptions
  );
}