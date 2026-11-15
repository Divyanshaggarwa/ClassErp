import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: corsHeaders });

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return jsonResponse({ error: "Method not allowed." }, 405);

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResponse({ error: "Supabase function secrets are not configured." }, 500);
    }

    const authorization = request.headers.get("Authorization");
    if (!authorization) return jsonResponse({ error: "Unauthorized." }, 401);

    const userClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) return jsonResponse({ error: "Unauthorized." }, 401);

    const { data: requester, error: requesterError } = await userClient
      .from("students")
      .select("is_cr")
      .eq("auth_user_id", user.id)
      .single();
    if (requesterError || !requester?.is_cr) {
      return jsonResponse({ error: requesterError?.message ?? "Only CRs can manage student accounts." }, 403);
    }

    let input: unknown;
    try {
      input = await request.json();
    } catch {
      return jsonResponse({ error: "Request body must be valid JSON." }, 400);
    }
    if (!isRecord(input) || typeof input.action !== "string") {
      return jsonResponse({ error: "A valid action is required." }, 400);
    }

    if (input.action === "verify-master-password") {
      const masterPassword = Deno.env.get("MASTER_DATABASE_PASSWORD");
      if (!masterPassword) {
        return jsonResponse({ error: "Master Database password is not configured on the server." }, 500);
      }
      if (typeof input.password !== "string" || input.password.length === 0) {
        return jsonResponse({ error: "Enter the Master Database password." }, 400);
      }
      if (input.password !== masterPassword) {
        return jsonResponse({ error: "Incorrect Master Database password." }, 401);
      }
      return jsonResponse({ success: true });
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    if (input.action === "create-student") {
      const fullName = typeof input.fullName === "string" ? input.fullName.trim() : "";
      const erpId = typeof input.erpId === "string" ? input.erpId.trim() : "";
      const classRoll = Number(input.classRoll);
      if (!fullName || !erpId || !Number.isInteger(classRoll) || classRoll < 1) {
        return jsonResponse({ error: "Name, ERP ID, and a valid class roll are required." }, 400);
      }

      const { data: existingErp, error: erpLookupError } = await admin
        .from("students")
        .select("id")
        .eq("erp_id", erpId)
        .maybeSingle();
      if (erpLookupError) return jsonResponse({ error: erpLookupError.message }, 500);
      if (existingErp) return jsonResponse({ error: "A student with this ERP ID already exists." }, 409);

      const { data: existingRoll, error: rollLookupError } = await admin
        .from("students")
        .select("id")
        .eq("class_roll", classRoll)
        .maybeSingle();
      if (rollLookupError) return jsonResponse({ error: rollLookupError.message }, 500);
      if (existingRoll) return jsonResponse({ error: "This class roll is already assigned to a student." }, 409);

      const emailDomain = Deno.env.get("ERP_EMAIL_DOMAIN")?.trim().toLowerCase() || "classerp.local";
      const authEmail = erpId.includes("@") ? erpId.toLowerCase() : `${erpId.toLowerCase()}@${emailDomain}`;
      const { data: authData, error: createAuthError } = await admin.auth.admin.createUser({
        email: authEmail,
        password: erpId,
        email_confirm: true,
        user_metadata: { full_name: fullName, erp_id: erpId },
      });
      let authUserId: string;
      let createdAuthUser = false;
      let reusableAuthUser: { id: string; user_metadata: unknown } | null = null;

      if (createAuthError) {
        if (!/already.*registered|already.*exists/i.test(createAuthError.message)) {
          return jsonResponse({ error: createAuthError.message }, 400);
        }

        for (let page = 1; page <= 100; page += 1) {
          const { data: userPage, error: listError } = await admin.auth.admin.listUsers({
            page,
            perPage: 1000,
          });
          if (listError) {
            return jsonResponse({ error: `Could not check the existing sign-in account: ${listError.message}` }, 500);
          }
          reusableAuthUser = userPage.users.find(
            (candidate) => candidate.email?.toLowerCase() === authEmail,
          ) ?? null;
          if (reusableAuthUser || userPage.users.length < 1000) break;
        }

        if (!reusableAuthUser) return jsonResponse({ error: createAuthError.message }, 409);

        const { data: linkedStudent, error: linkedStudentError } = await admin
          .from("students")
          .select("erp_id")
          .eq("auth_user_id", reusableAuthUser.id)
          .maybeSingle();
        if (linkedStudentError) return jsonResponse({ error: linkedStudentError.message }, 500);
        if (linkedStudent) {
          return jsonResponse({
            error: `The sign-in account for ${authEmail} is already linked to student ${linkedStudent.erp_id}.`,
          }, 409);
        }
        authUserId = reusableAuthUser.id;
      } else {
        authUserId = authData.user.id;
        createdAuthUser = true;
      }

      const { data: insertedStudent, error: insertError } = await admin.from("students").insert({
        class_roll: classRoll,
        erp_id: erpId,
        full_name: fullName,
        father_name: typeof input.fatherName === "string" ? input.fatherName.trim() || null : null,
        mobile: typeof input.mobile === "string" ? input.mobile.trim() || null : null,
        email: typeof input.email === "string" ? input.email.trim() || null : null,
        university_roll: typeof input.univRoll === "string" ? input.univRoll.trim() || null : null,
        auth_user_id: authUserId,
        is_cr: false,
        must_change_password: true,
        profile_completed: false,
      }).select("id").single();
      if (insertError) {
        const { error: rollbackError } = createdAuthUser
          ? await admin.auth.admin.deleteUser(authUserId)
          : { error: null };
        const rollbackMessage = rollbackError ? ` Account rollback also failed: ${rollbackError.message}` : "";
        return jsonResponse({ error: `${insertError.message}${rollbackMessage}` }, 400);
      }

      if (reusableAuthUser) {
        const { error: updateAuthError } = await admin.auth.admin.updateUserById(authUserId, {
          password: erpId,
          email_confirm: true,
          user_metadata: {
            ...(isRecord(reusableAuthUser.user_metadata) ? reusableAuthUser.user_metadata : {}),
            full_name: fullName,
            erp_id: erpId,
          },
        });
        if (updateAuthError) {
          const { error: rollbackError } = await admin
            .from("students")
            .delete()
            .eq("id", insertedStudent.id);
          const rollbackMessage = rollbackError ? ` Student record rollback also failed: ${rollbackError.message}` : "";
          return jsonResponse({ error: `${updateAuthError.message}${rollbackMessage}` }, 400);
        }
      }
      return jsonResponse({ success: true });
    }

    if (input.action === "update-student") {
      if (typeof input.studentId !== "string" || !isRecord(input.updates)) {
        return jsonResponse({ error: "A student ID and valid updates are required." }, 400);
      }
      const updates = input.updates;
      const fullName = typeof updates.full_name === "string" ? updates.full_name.trim() : "";
      const classRoll = Number(updates.class_roll);
      if (!fullName || !Number.isInteger(classRoll) || classRoll < 1) {
        return jsonResponse({ error: "Name and a valid class roll are required." }, 400);
      }
      if (updates.custom_data !== undefined && !isRecord(updates.custom_data)) {
        return jsonResponse({ error: "Custom data must be a JSON object." }, 400);
      }

      const safeUpdates = {
        full_name: fullName,
        class_roll: classRoll,
        father_name: typeof updates.father_name === "string" ? updates.father_name.trim() || null : null,
        mobile: typeof updates.mobile === "string" ? updates.mobile.trim() || null : null,
        email: typeof updates.email === "string" ? updates.email.trim() || null : null,
        university_roll: typeof updates.university_roll === "string" ? updates.university_roll.trim() || null : null,
        ...(updates.custom_data === undefined ? {} : { custom_data: updates.custom_data }),
      };
      const { data, error } = await admin
        .from("students")
        .update(safeUpdates)
        .eq("id", input.studentId)
        .select("id")
        .maybeSingle();
      if (error) return jsonResponse({ error: error.message }, 400);
      if (!data) return jsonResponse({ error: "Student not found." }, 404);
      return jsonResponse({ success: true });
    }

    if (input.action === "reset-student-password") {
      if (typeof input.studentId !== "string") {
        return jsonResponse({ error: "A student ID is required." }, 400);
      }
      const { data: student, error: studentError } = await admin
        .from("students")
        .select("auth_user_id, erp_id")
        .eq("id", input.studentId)
        .maybeSingle();
      if (studentError) return jsonResponse({ error: studentError.message }, 500);
      if (!student?.auth_user_id) return jsonResponse({ error: "Student auth account not found." }, 404);

      const { error: passwordError } = await admin.auth.admin.updateUserById(
        student.auth_user_id,
        { password: student.erp_id },
      );
      if (passwordError) return jsonResponse({ error: passwordError.message }, 400);

      const { error: profileError } = await admin
        .from("students")
        .update({ must_change_password: true })
        .eq("id", input.studentId);
      if (profileError) return jsonResponse({ error: profileError.message }, 500);
      return jsonResponse({ success: true });
    }

    if (input.action === "delete-student") {
      if (typeof input.studentId !== "string") {
        return jsonResponse({ error: "A student ID is required." }, 400);
      }
      const { data: student, error: studentError } = await admin
        .from("students")
        .select("auth_user_id")
        .eq("id", input.studentId)
        .maybeSingle();
      if (studentError) return jsonResponse({ error: studentError.message }, 500);
      if (!student) return jsonResponse({ error: "Student not found." }, 404);

      const { error: deleteError } = await admin.from("students").delete().eq("id", input.studentId);
      if (deleteError) return jsonResponse({ error: deleteError.message }, 400);
      if (student.auth_user_id) {
        const { error: authDeleteError } = await admin.auth.admin.deleteUser(student.auth_user_id);
        if (authDeleteError) {
          return jsonResponse({ error: `Student record deleted, but auth account cleanup failed: ${authDeleteError.message}` }, 500);
        }
      }
      return jsonResponse({ success: true });
    }

    return jsonResponse({ error: "Unsupported mobile admin action." }, 400);
  } catch (error) {
    return jsonResponse({ error: error instanceof Error ? error.message : "Unexpected mobile backend error." }, 500);
  }
});
