export type OnboardingStatus = "not_logged_in" | "profile_pending" | "active";

export type UserRow = {
  id: string;
  erp_id: string;
  serial_no: number;
  name: string;
  role: "student" | "cr";
  must_change_password: boolean;
  profile_completed: boolean;
  first_login_at: string | null;
};

export function nextRoute(profile: UserRow | null): string {
  if (!profile) return "/(auth)/login";
  if (profile.must_change_password) return "/(auth)/change-password";
  if (!profile.profile_completed) return "/(auth)/complete-profile";
  
  // Return literal paths
  return profile.role === "cr" ? "/cr/dashboard" : "/student/dashboard";
}