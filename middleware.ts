import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

export async function middleware(req: NextRequest) {
  const res = NextResponse.next();
  const { pathname } = req.nextUrl;
  const isSessionApiRoute =
    pathname === "/api/sessions/start" ||
    pathname === "/api/sessions/join" ||
    /^\/api\/sessions\/[^/]+(?:\/override)?$/.test(pathname);
  const isMobileApiRoute =
    pathname === "/api/export-master" ||
    pathname === "/api/admin/add-student" ||
    pathname === "/api/admin/reset-password" ||
    /^\/api\/pdf\/[^/]+$/.test(pathname) ||
    /^\/api\/forms\/[^/]+\/pdf$/.test(pathname);
  if (isSessionApiRoute || isMobileApiRoute) return res;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => req.cookies.getAll(),
        setAll: (all: { name: string; value: string; options: any }[]) => {
          all.forEach(({ name, value, options }) => {
            req.cookies.set(name, value); // Set for immediate use in this request
            res.cookies.set(name, value, options); // Set for the browser
          });
        },
      },
    }
  );

  // 1. Check Auth
  let user = null;
  try {
    const { data } = await supabase.auth.getUser();
    user = data.user;
  } catch (e) {
    // Failsafe
  }

  const isAuthRoute = ["/login", "/change-password", "/complete-profile"].includes(pathname);

  // Not logged in -> Block everything except auth routes
  if (!user) {
    if (isAuthRoute) return res;
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // 2. Fetch Student Record
  let student = null;
  try {
    const { data } = await supabase
      .from("students")
      .select("must_change_password, profile_completed, is_cr")
      .eq("auth_user_id", user.id)
      .single();
    student = data;
  } catch (e) {
    // If DB fails, kick to login
    return NextResponse.redirect(new URL("/login", req.url));
  }

  if (!student) {
    // If no student record exists for this auth user, log them out or send to login
    return NextResponse.redirect(new URL("/login", req.url));
  }

  // 3. Forced Password Change
  if (student.must_change_password && pathname !== "/change-password") {
    return NextResponse.redirect(new URL("/change-password", req.url));
  }

  // 4. Forced Profile Completion
  if (!student.profile_completed && pathname !== "/complete-profile") {
    return NextResponse.redirect(new URL("/complete-profile", req.url));
  }

  // 5. Fully Setup -> Kick them away from Auth pages and Root (/)
  if (student.profile_completed) {
    if (isAuthRoute || pathname === "/") {
      return NextResponse.redirect(new URL(student.is_cr ? "/cr/dashboard" : "/student/dashboard", req.url));
    }

    // 6. Strict Role-Based Access Control
    if (student.is_cr && pathname.startsWith("/student")) {
      return NextResponse.redirect(new URL("/cr/dashboard", req.url));
    }
    if (!student.is_cr && pathname.startsWith("/cr")) {
      return NextResponse.redirect(new URL("/student/dashboard", req.url));
    }
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};