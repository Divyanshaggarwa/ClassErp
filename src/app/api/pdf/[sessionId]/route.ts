import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";
import { renderToStream } from "@react-pdf/renderer";
import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const fieldWeights: Record<string, number> = {
  roll: 10, name: 25, erp: 15, status: 12, email: 28, mobile: 15, father: 25, univ_roll: 15,
};

export async function GET(req: Request, { params }: { params: { sessionId: string } }) {
  const supabase = supabaseServer(req);
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { data: requester, error: requesterError } = await supabase
    .from("students")
    .select("is_cr")
    .eq("auth_user_id", user.id)
    .single();
  if (requesterError || !requester?.is_cr) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const { searchParams } = new URL(req.url);
  let fields = searchParams.get('fields')?.split(',') || ['roll', 'name', 'erp', 'status'];

  const admin = supabaseAdmin();
  const { data: session } = await admin.from("sessions").select("*, subjects(name, code)").eq("id", params.sessionId).single();
  if (!session) return NextResponse.json({ error: "Session not found" }, { status: 404 });

  const { data: attendance } = await admin.from("attendance").select("*").eq("session_id", params.sessionId).in("status", ["present", "late"]);
  const { data: students } = await admin.from("students").select("*").order("class_roll");

  const presentStudents = (students || []).map(student => {
    const att = (attendance || []).find(a => a.student_id === student.id);
    return att ? { ...student, attendanceStatus: att.status } : null;
  }).filter(Boolean);

  const totalWeight = fields.reduce((sum, field) => sum + (fieldWeights[field] || 15), 0);
  const getColumnWidth = (field: string) => `${((fieldWeights[field] || 15) / totalWeight) * 100}%`;

  // DYNAMIC SIZING: If many columns are selected, shrink font and padding to fit
  const isCompact = fields.length > 5;
  const fontSize = isCompact ? 7 : 9;
  const padding = isCompact ? 3 : 5;

  // Rebuild styles dynamically based on selection
  const styles = StyleSheet.create({
    page: { padding: 30, fontFamily: 'Helvetica', fontSize: 10, color: '#333' },
    headerContainer: { textAlign: 'center', marginBottom: 15, borderBottom: '1px solid #E2E8F0', paddingBottom: 10 },
    title: { fontSize: 18, fontWeight: 'bold', color: '#4F46E5', marginBottom: 4 },
    subtitle: { fontSize: 11, color: '#475569', marginBottom: 2 },
    table: { width: "100%", borderStyle: "solid", borderWidth: 1, borderColor: '#E2E8F0', borderRightWidth: 0, borderBottomWidth: 0 },
    tableRow: { flexDirection: "row", width: "100%", flexWrap: 'wrap' },
    tableColHeader: { 
      borderStyle: "solid", borderWidth: 1, borderColor: '#E2E8F0', borderLeftWidth: 0, borderTopWidth: 0, 
      backgroundColor: '#F8FAFC', padding: padding, flexWrap: 'wrap' 
    },
    tableCol: { 
      borderStyle: "solid", borderWidth: 1, borderColor: '#E2E8F0', borderLeftWidth: 0, borderTopWidth: 0, 
      padding: padding, flexWrap: 'wrap' // Forces content to wrap inside the column
    },
    cellHeader: { fontWeight: 'bold', fontSize: fontSize, textTransform: 'uppercase', color: '#475569', lineHeight: 1.2 },
    cellText: { fontSize: fontSize, lineHeight: 1.3, wordBreak: 'break-all' }, // wordBreak prevents long emails from overflowing
    footer: { position: 'absolute', bottom: 20, left: 30, right: 30, textAlign: 'center', fontSize: 8, color: '#94A3B8' }
  });

  const fieldLabels: Record<string, string> = {
    roll: "Roll No", name: "Student Name", erp: "ERP ID", 
    status: "Status", email: "Email", mobile: "Mobile", father: "Father's Name", univ_roll: "Univ Roll"
  };

  const dateStr = new Date(session.started_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const timeStr = new Date(session.started_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const MyDocument = () => (
    React.createElement(Document, {},
      React.createElement(Page, { size: "A4", style: styles.page },
        React.createElement(View, { style: styles.headerContainer },
          React.createElement(Text, { style: styles.title }, "ClassERP Attendance Report"),
          React.createElement(Text, { style: styles.subtitle }, `${session.subjects?.name} (${session.subjects?.code})`),
          React.createElement(Text, { style: styles.subtitle }, `Date: ${dateStr} | Time: ${timeStr}`),
          React.createElement(Text, { style: { ...styles.subtitle, marginTop: 4, fontWeight: 'bold' } }, `Total Present: ${presentStudents.length} Students`)
        ),
        
        React.createElement(View, { style: styles.table },
          React.createElement(View, { style: styles.tableRow },
            ...fields.map(f => React.createElement(View, { style: { ...styles.tableColHeader, width: getColumnWidth(f) }, key: `h-${f}` }, 
              React.createElement(Text, { style: styles.cellHeader }, fieldLabels[f] || f)
            ))
          ),
          ...presentStudents.map((s: any, i: number) => 
            React.createElement(View, { style: styles.tableRow, key: i, wrap: false },
              ...fields.map(f => {
                let val = "";
                
                // Base fields
                if (f === 'roll') val = String(s.class_roll).padStart(2, '0');
                else if (f === 'name') val = s.full_name;
                else if (f === 'erp') val = s.erp_id;
                else if (f === 'status') val = s.attendanceStatus.toUpperCase();
                else if (f === 'email') val = s.email || "-";
                else if (f === 'mobile') val = s.mobile || "-";
                else if (f === 'father') val = s.father_name || "-";
                
                // DYNAMIC CUSTOM FIELD
                else if (f.startsWith('custom_')) {
                  const customKey = f.replace('custom_', '');
                  val = s.custom_data?.[customKey] || "-";
                }

                return React.createElement(View, { style: { ...styles.tableCol, width: getColumnWidth(f) }, key: `c-${f}` }, 
                  React.createElement(Text, { style: styles.cellText }, val)
                );
              })
            )
          )
        ),
        React.createElement(Text, { style: styles.footer, render: ({ pageNumber, totalPages }: any) => `Page ${pageNumber} of ${totalPages} - Generated by ClassERP` })
      )
    )
  );

  const stream = await renderToStream(React.createElement(MyDocument));
  
  return new NextResponse(stream as any, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="attendance_${session.subjects?.code}.pdf"`,
    },
  });
}