import { NextResponse } from "next/server";
import { supabaseServer, supabaseAdmin } from "@/lib/supabase/server";
import { renderToStream } from "@react-pdf/renderer";
import React from "react";
import { Document, Page, Text, View, StyleSheet } from "@react-pdf/renderer";

const styles = StyleSheet.create({
  page: { padding: 40, fontFamily: 'Helvetica', fontSize: 10, color: '#333' },
  headerContainer: { textAlign: 'center', marginBottom: 20, borderBottom: '1px solid #E2E8F0', paddingBottom: 10 },
  title: { fontSize: 18, fontWeight: 'bold', color: '#4F46E5', marginBottom: 4 },
  subtitle: { fontSize: 12, color: '#475569', marginBottom: 2 },
  table: { width: "100%", borderStyle: "solid", borderWidth: 1, borderColor: '#E2E8F0', borderRightWidth: 0, borderBottomWidth: 0 },
  tableRow: { flexDirection: "row", width: "100%" },
  tableColHeader: { borderStyle: "solid", borderWidth: 1, borderColor: '#E2E8F0', borderLeftWidth: 0, borderTopWidth: 0, backgroundColor: '#F8FAFC', padding: 6 },
  tableCol: { borderStyle: "solid", borderWidth: 1, borderColor: '#E2E8F0', borderLeftWidth: 0, borderTopWidth: 0, padding: 6 },
  cellHeader: { fontWeight: 'bold', fontSize: 9, textTransform: 'uppercase', color: '#475569' },
  cellText: { fontSize: 9, lineHeight: 1.3, wordBreak: 'break-all' },
  footer: { position: 'absolute', bottom: 30, left: 40, right: 40, textAlign: 'center', fontSize: 8, color: '#94A3B8' }
});

export async function GET(req: Request) {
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
  const requestedFields = searchParams.get('fields')?.split(',') || ['roll', 'name', 'erp'];

  const admin = supabaseAdmin();
  const { data: students } = await admin.from("students").select("*").order("class_roll");

  // Column Widths (Dynamic based on field type)
  const weights: Record<string, number> = { 
    roll: 10, name: 25, erp: 15, mobile: 15, email: 25, father: 20, univ_roll: 15 
  };
  requestedFields.forEach((f: string) => { if (!weights[f]) weights[f] = 20; }); // Default for custom fields
  
  const totalWeight = requestedFields.reduce((sum: number, field: string) => sum + (weights[field] || 20), 0);
  const getColumnWidth = (field: string) => `${((weights[field] || 20) / totalWeight) * 100}%`;

  const MyDocument = () => (
    React.createElement(Document, {},
      React.createElement(Page, { size: "A4", style: styles.page },
        React.createElement(View, { style: styles.headerContainer },
          React.createElement(Text, { style: styles.title }, `Master Student Data Export`),
          React.createElement(Text, { style: styles.subtitle }, `Generated on ${new Date().toLocaleDateString()}`),
          React.createElement(Text, { style: { ...styles.subtitle, marginTop: 4, fontWeight: 'bold' } }, `Total Students: ${students?.length || 0}`)
        ),
        
        React.createElement(View, { style: styles.table },
          React.createElement(View, { style: styles.tableRow },
            ...requestedFields.map((f: string) => {
              // Format headers nicely
              const label = f === 'roll' ? 'Roll' : f === 'name' ? 'Name' : f === 'erp' ? 'ERP ID' : f.replace(/_/g, ' ').toUpperCase();
              return React.createElement(View, { style: { ...styles.tableColHeader, width: getColumnWidth(f) }, key: f }, 
                React.createElement(Text, { style: styles.cellHeader }, label)
              );
            })
          ),
          ...(students || []).map((s: any, i: number) => 
            React.createElement(View, { style: styles.tableRow, key: i, wrap: false },
              ...requestedFields.map((f: string) => {
                let val = "";
                // Standard fields
                if (f === 'roll') val = String(s.class_roll).padStart(2, '0');
                else if (f === 'name') val = s.full_name;
                else if (f === 'erp') val = s.erp_id;
                else if (f === 'mobile') val = s.mobile || "-";
                else if (f === 'email') val = s.email || "-";
                else if (f === 'father') val = s.father_name || "-";
                else if (f === 'univ_roll') val = s.university_roll || "-";
                // Custom fields
                else val = s.custom_data?.[f] || "-";
                
                return React.createElement(View, { style: { ...styles.tableCol, width: getColumnWidth(f) }, key: f }, 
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
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="Faculty_Data_Export.pdf"` },
  });
}