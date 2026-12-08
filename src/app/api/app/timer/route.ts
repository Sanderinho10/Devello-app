import { NextResponse, type NextRequest } from "next/server";
import { errorResponse, sessionOr401 } from "@/lib/api";
import { osloDato, pluss } from "@/lib/kalender/oslo";
import { dato } from "@/lib/ordre/api";
import { ordreModulEllers403 } from "@/lib/ordre/tilgang";
import { supabaseAdmin } from "@/lib/supabase/server";

/**
 * Timene mine: alle føringene til den innloggede i en periode, på tvers av
 * ordrer og interntid. Til ukeoversikten under Meg i montørappen.
 *
 *   GET /api/app/timer?fra=YYYY-MM-DD&til=YYYY-MM-DD
 *
 * Uten datoer: de siste 7 dagene til og med i dag. Høyst 62 dager.
 * Bare egne føringer, og alltid innenfor selskapet i sesjonen.
 */
export async function GET(request: NextRequest) {
  const session = await sessionOr401();
  if (session instanceof NextResponse) return session;

  try {
    const admin = supabaseAdmin();
    const avvist = await ordreModulEllers403(admin, session.companyId);
    if (avvist) return avvist;

    const p = request.nextUrl.searchParams;
    const til = dato(p.get("til")) ?? osloDato(new Date());
    let fra = dato(p.get("fra")) ?? pluss(til, -6);
    if (fra > til) fra = til;
    if (pluss(fra, 62) < til) fra = pluss(til, -62);

    const { data, error } = await admin
      .from("time_entries")
      .select(
        "id, order_id, internal_activity_id, work_date, price_item_id, time_type_name, hours, note, invoice_draft_id, client_id, created_at, orders(order_no, title, status), internal_activities(name)",
      )
      .eq("company_id", session.companyId)
      .eq("user_id", session.userId)
      .gte("work_date", fra)
      .lte("work_date", til)
      .order("work_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw new Error(error.message);

    type Rad = {
      id: string;
      order_id: string | null;
      internal_activity_id: string | null;
      work_date: string;
      price_item_id: string | null;
      time_type_name: string;
      hours: number | string;
      note: string | null;
      invoice_draft_id: string | null;
      client_id: string | null;
      created_at: string;
      orders: { order_no: number; title: string; status: string } | null;
      internal_activities: { name: string } | null;
    };

    const timer = ((data ?? []) as unknown as Rad[]).map((r) => ({
      id: r.id,
      order_id: r.order_id,
      order_no: r.orders?.order_no ?? null,
      order_title: r.orders?.title ?? null,
      order_status: r.orders?.status ?? null,
      internal_activity_id: r.internal_activity_id,
      activity_name: r.internal_activities?.name ?? null,
      work_date: r.work_date,
      price_item_id: r.price_item_id,
      time_type_name: r.time_type_name,
      hours: Number(r.hours),
      note: r.note,
      invoice_draft_id: r.invoice_draft_id,
      client_id: r.client_id,
      created_at: r.created_at,
    }));

    return NextResponse.json({ fra, til, timer });
  } catch (err) {
    return errorResponse(err);
  }
}
