import { redirect } from "next/navigation";
import { supabaseServer } from "@/lib/supabase/server";

export default async function RootPage() {
  const supabase = supabaseServer();

  // 1. Check if user is logged in
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  // 2. Check student status
  const { data: student } = await supabase
    .from("students")
    .select("must_change_password, profile_completed, is_cr")
    .eq("auth_user_id", user.id)
    .single();

  if (!student) {
    redirect("/login");
  }

  // 3. Route to the exact correct step
  if (student.must_change_password) {
    redirect("/change-password");
  }

  if (!student.profile_completed) {
    redirect("/complete-profile");
  }

  if (student.is_cr) {
    redirect("/cr/dashboard");
  } else {
    redirect("/student/dashboard");
  }
}