import { useRouter } from "expo-router";
import { useMemo, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { Banner, Gruppe, Ikon, Pille, Rad, UtboksMerke } from "@/components/ui";
import { feilTekst } from "@/lib/api";
import { dagTittel, isoDato, kortDato, timer as fmtTimer, ukeDager, ukenummer, ukeStart } from "@/lib/format";
import { aapneRetting } from "@/lib/rettTime";
import { useMineTimer, useOrdrar } from "@/lib/sporringar";
import { farge, radius, skrift, skygge, tabellTall } from "@/lib/tema";
import type { MinTime } from "@/lib/typer";
import { useUtboks } from "@/lib/utboks/db";
import type { TimePayload, UtboksRad } from "@/lib/utboks/typer";

type Foering = MinTime & { _utboks?: UtboksRad };

/**
 * Timene mine, uke for uke: sum for uka, sum per dag, og hver føring på
 * tvers av ordrer og interntid. Hverdager uten timer vises, så montøren ser
 * hva som mangler. Føringer som ligger i utboksen er med, merket «Sendes».
 * Trykk på en føring for å rette den.
 */
export function MineTimer() {
  const router = useRouter();
  const [mandag, setMandag] = useState(() => ukeStart(new Date()));
  const dager = useMemo(() => ukeDager(mandag), [mandag]);
  const fra = isoDato(dager[0]);
  const til = isoDato(dager[6]);
  const { data, isPending, error, refetch, isFetching } = useMineTimer(fra, til);
  const utboks = useUtboks();
  const ordrar = useOrdrar().data;

  const iDag = isoDato(new Date());
  const erDenneUka = fra === isoDato(ukeStart(new Date()));

  const foeringer = useMemo<Foering[]>(() => {
    const paaServer = new Set((data ?? []).map((t) => t.client_id).filter(Boolean));
    const lokale: Foering[] = utboks
      .filter((r) => r.type === "time" && !paaServer.has(r.client_id))
      .map((r) => {
        const p = JSON.parse(r.payload) as TimePayload;
        const o = ordrar?.find((x) => x.id === r.ordre_id);
        return {
          id: r.client_id,
          order_id: r.ordre_id,
          order_no: o?.order_no ?? null,
          order_title: o?.title ?? null,
          order_status: o?.status ?? null,
          internal_activity_id: null,
          activity_name: null,
          work_date: p.work_date,
          price_item_id: p.price_item_id,
          time_type_name: p.time_type_name,
          hours: p.hours,
          note: p.note,
          invoice_draft_id: null,
          client_id: r.client_id,
          created_at: r.laga_kl,
          _utboks: r,
        };
      })
      .filter((t) => t.work_date >= fra && t.work_date <= til);
    return [...lokale, ...(data ?? [])];
  }, [data, utboks, ordrar, fra, til]);

  const perDag = useMemo(() => {
    const m = new Map<string, Foering[]>();
    for (const t of foeringer) m.set(t.work_date, [...(m.get(t.work_date) ?? []), t]);
    return m;
  }, [foeringer]);

  const sum = foeringer.reduce((n, t) => n + t.hours, 0);
  // Hverdager som er passert uten en eneste føring. I dag teller ikke — dagen er ikke over.
  const mangler = dager.slice(0, 5).filter((d) => isoDato(d) < iDag && !perDag.has(isoDato(d))).length;

  const flytt = (uker: number) => {
    const d = new Date(mandag);
    d.setDate(d.getDate() + uker * 7);
    setMandag(d);
  };

  // Hverdager fram til og med i dag, og alle dager der det er ført noe.
  // Nyeste dag øverst, som timelista på ordren.
  const visteDager = dager.filter((d, i) => perDag.has(isoDato(d)) || (i < 5 && isoDato(d) <= iDag)).reverse();

  return (
    <View style={s.wrap}>
      <View style={s.kort}>
        <View style={s.ukeRad}>
          <Pressable accessibilityRole="button" accessibilityLabel="Forrige uke" hitSlop={8} onPress={() => flytt(-1)} style={s.pil}>
            <Ikon navn="chevron-back" storleik={22} farge={farge.aksent} />
          </Pressable>
          <View style={s.ukeMidt}>
            <Text style={skrift.overskrift}>
              Uke {ukenummer(mandag)}
              {erDenneUka ? " · denne uka" : ""}
            </Text>
            <Text style={[skrift.liten, tabellTall]}>
              {kortDato(dager[0])} – {kortDato(dager[6])}
            </Text>
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel="Neste uke" hitSlop={8} onPress={() => flytt(1)} disabled={erDenneUka} style={[s.pil, erDenneUka && s.av]}>
            <Ikon navn="chevron-forward" storleik={22} farge={farge.aksent} />
          </Pressable>
        </View>
        <View style={s.sumRad}>
          <Text style={s.sum}>{fmtTimer(sum)}</Text>
          {isFetching && !isPending ? <ActivityIndicator color={farge.tekstTertiaer} /> : null}
          <View style={s.fyll} />
          {mangler ? <Pille tekst={mangler === 1 ? "1 dag uten timer" : `${mangler} dager uten timer`} tone="oransje" /> : null}
        </View>
        {!erDenneUka ? (
          <Pressable onPress={() => setMandag(ukeStart(new Date()))} hitSlop={8}>
            <Text style={s.lenke}>Til denne uka</Text>
          </Pressable>
        ) : null}
      </View>

      {error && !data ? <Banner tekst={feilTekst(error)} handling="Prøv igjen" onHandling={() => refetch()} /> : null}
      {isPending && !data ? <ActivityIndicator color={farge.tekstTertiaer} style={s.laster} /> : null}

      {data || foeringer.length
        ? visteDager.map((d) => {
            const dag = isoDato(d);
            const rader = perDag.get(dag) ?? [];
            const dagSum = rader.reduce((n, t) => n + t.hours, 0);
            const igjen = dag >= iDag;
            return (
              <Gruppe key={dag} tittel={dagTittel(d)} hoyre={rader.length ? fmtTimer(dagSum) : undefined}>
                {rader.length === 0 ? (
                  <Rad>
                    <Text style={[skrift.under, !igjen && s.mangler]}>{igjen ? "Ingen timer ennå" : "Ingen timer ført"}</Text>
                  </Rad>
                ) : (
                  rader.map((t) => {
                    const kanRettes = !t.invoice_draft_id && !!t.order_id && t.order_status !== "fakturert" && t.order_status !== "avbrutt";
                    const hva = t.order_id ? `#${t.order_no ?? "?"}${t.order_title ? ` · ${t.order_title}` : ""}` : `Interntid · ${t.activity_name ?? ""}`;
                    return (
                      <Rad
                        key={t.id}
                        onPress={kanRettes ? () => aapneRetting(router, { ...t, utboksId: t._utboks?.id ?? null }) : undefined}
                        hoyre={
                          <View style={s.hoyre}>
                            <Text style={s.timer}>{fmtTimer(t.hours)}</Text>
                            {kanRettes ? <Ikon navn="create-outline" storleik={18} farge={farge.tekstTertiaer} /> : null}
                          </View>
                        }
                      >
                        <Text style={skrift.overskrift} numberOfLines={1}>
                          {hva}
                        </Text>
                        <Text style={skrift.under} numberOfLines={1}>
                          {t.time_type_name}
                          {t.invoice_draft_id ? " · fakturert" : ""}
                        </Text>
                        {t.note ? (
                          <Text style={s.notat} numberOfLines={2}>
                            {t.note}
                          </Text>
                        ) : null}
                        {t._utboks ? (
                          <View style={s.merke}>
                            <UtboksMerke rad={t._utboks} />
                          </View>
                        ) : null}
                      </Rad>
                    );
                  })
                )}
              </Gruppe>
            );
          })
        : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 18 },
  kort: { backgroundColor: farge.flate, borderRadius: radius.lg, padding: 14, gap: 10, ...skygge },
  ukeRad: { flexDirection: "row", alignItems: "center", gap: 8 },
  ukeMidt: { flex: 1, alignItems: "center", gap: 2 },
  pil: { width: 44, height: 44, alignItems: "center", justifyContent: "center", borderRadius: 22, backgroundColor: farge.aksentMyk },
  av: { opacity: 0.35 },
  sumRad: { flexDirection: "row", alignItems: "center", gap: 10 },
  sum: { fontSize: 34, fontWeight: "700", letterSpacing: -0.8, color: farge.tekst, ...tabellTall },
  fyll: { flex: 1 },
  lenke: { fontSize: 15, fontWeight: "600", color: farge.aksent },
  laster: { marginVertical: 12 },
  mangler: { color: farge.advarsel },
  hoyre: { flexDirection: "row", alignItems: "center", gap: 8 },
  timer: { fontSize: 17, fontWeight: "600", color: farge.tekst, ...tabellTall },
  notat: { fontSize: 15, color: farge.tekst, marginTop: 2, lineHeight: 20 },
  merke: { marginTop: 4 },
});
