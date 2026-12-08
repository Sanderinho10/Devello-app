import type { useRouter } from "expo-router";

type Router = ReturnType<typeof useRouter>;

export interface TimeTilRetting {
  id: string;
  order_id: string | null;
  work_date: string;
  hours: number;
  price_item_id: string | null;
  time_type_name: string;
  note: string | null;
  /** Satt når føringen ennå ligger i utboksen. */
  utboksId: number | null;
}

/** Åpner timeskjemaet ferdig utfylt for retting — fra ordren og fra ukeoversikten. */
export function aapneRetting(router: Router, t: TimeTilRetting) {
  if (!t.order_id) return;
  router.push({
    pathname: "/ny-time",
    params: {
      ordre: t.order_id,
      dato: t.work_date,
      timar: String(t.hours),
      timetype: t.price_item_id ?? "",
      typenavn: t.time_type_name,
      notat: t.note ?? "",
      ...(t.utboksId !== null ? { utboks: String(t.utboksId) } : { id: t.id }),
    },
  });
}
