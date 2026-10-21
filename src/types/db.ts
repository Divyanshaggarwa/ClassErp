export type Student = {
  id: string;
  class_roll: number;
  erp_id: string;
  full_name: string;
  father_name: string | null;
  mobile: string | null;
  university_roll: string | null;
  auth_user_id: string | null;
  is_cr: boolean;
  must_change_password: boolean;
  profile_completed: boolean;
};

export type Subject = {
  id: string;
  code: string;
  name: string;
  faculty: string | null;
  semester: number;
  icon: string;
};

export type Session = {
  id: string;
  subject_id: string;
  started_by: string;
  passkey: string;
  status: "live" | "ended" | "paused";
  duration_minutes: number;
  extension_minutes: number;
  started_at: string;
  ends_at: string;
  ended_at: string | null;
  resumed_at: string | null;
  resume_count: number;
  total_students: number;
};

export type Attendance = {
  id: string;
  session_id: string;
  student_id: string;
  status: "present" | "late" | "absent";
  marked_at: string;
  marked_by: "self" | "cr_override" | "auto";
};

export type AttendanceWithStudent = Attendance & { student: Student };