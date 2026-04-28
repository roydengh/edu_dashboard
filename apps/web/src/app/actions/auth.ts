"use server";

import { cookies } from "next/headers";
import { logActivity } from "./activity";

const TEACHER_PASSCODE = process.env.TEACHER_PASSCODE || "1234";
const COOKIE_NAME = "teacher_auth";

export async function loginTeacher(passcode: string) {
  if (passcode === TEACHER_PASSCODE) {
    const cookieStore = await cookies();
    cookieStore.set(COOKIE_NAME, "authenticated", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 60 * 60 * 8,
      path: "/",
    });

    await logActivity("teacher_login", "teacher", "Teacher", {
      details: "Teacher logged in successfully",
    });

    return { success: true };
  }
  return { success: false, error: "Invalid passcode" };
}

export async function logoutTeacher() {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
  return { success: true };
}

export async function checkTeacherAuth() {
  const cookieStore = await cookies();
  const auth = cookieStore.get(COOKIE_NAME);
  return auth?.value === "authenticated";
}
