import { useRouter } from "expo-router";
import { useMemo } from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { FaneBunn } from "@/components/FaneBunn";
import { Gruppe, Ikon, Laster, Rad, Tom, UtboksMerke } from "@/components/ui";
import { useRullHode } from "@/components/OrdreHode";
import { dagTittel, fraIsoDato, timer as fmtTimer } from "@/lib/format";
import { useMeg, useOrdreMedUtboks, type TimeRad } from "@/lib/sporringar";
import { farge, marg, skrift, tabellTall } from "@/lib/tema";
import { useOrdreId } from "@/lib/useOrdreId";
import { aapneRetting } from "@/lib/rettTime";

/** Timer på ordren, dag for dag med sum, nyeste først. Trykk på en egen rad for å rette eller slette den. */
export default function TimerFane() {
  const id = useOrdreId();
  const router = useRouter();
  const meg = useMeg().data;
  const { sammenslaatt, isPending, isRefetching, refetch, data } = useOrdreMedUtboks(id);
  const onScroll = useRullHode("timer");

  const dager = useMemo(() => {
    const perDag = new Map<string, TimeRad[]>();
    for (const t of sammenslaatt.timer) perDag.set(t.work_date, [...(perDag.get(t.work_date) ?? []), t]);
    return [...perDag.entries()].sort((a, b) => (a[0] < b[0] ? 1 : -1));
  }, [sammenslaatt.timer]);

  return (
    <View style={s.fyll}>
      {isPending && !data ? (
        <Laster />
      ) : (
        <ScrollView
          contentContainerStyle={s.liste}
          onScroll={onScroll}
          scrollEventThrottle={32}
          refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => void refetch()} tintColor={farge.tekstTertiaer} />}
        >
          {dager.length === 0 ? <Tom ikon="time-outline" tekst="Ingen timer ført ennå" under="Trykk «Før timer» når du har vært på jobben." /> : null}
          {dager.map(([dag, rader]) => {
            const d = fraIsoDato(dag);
            const sum = rader.reduce((n, t) => n + t.hours, 0);
            return (
              <Gruppe key={dag} tittel={d ? dagTittel(d) : dag} hoyre={fmtTimer(sum)}>
                {rader.map((t) => {
                  // Egne timer kan rettes — men ikke de som alt er med på et fakturaforslag.
                  const egen = !!meg && t.user_id === meg.user.id && !t.invoice_draft_id;
                  return (
                    <Rad
                      key={t.id}
                      onPress={egen ? () => aapneRetting(router, { ...t, utboksId: t._utboks?.id ?? null }) : undefined}
                      hoyre={
                        <View style={s.hoyre}>
                          <Text style={s.timer}>{fmtTimer(t.hours)}</Text>
                          {egen ? <Ikon navn="create-outline" storleik={18} farge={farge.tekstTertiaer} /> : null}
                        </View>
                      }
                    >
                      <Text style={skrift.overskrift}>{t.time_type_name}</Text>
                      <Text style={skrift.under}>{t.user_name}</Text>
                      {t.note ? <Text style={s.notat}>{t.note}</Text> : null}
                      {t._utboks ? (
                        <View style={s.merke}>
                          <UtboksMerke rad={t._utboks} />
                        </View>
                      ) : null}
                    </Rad>
                  );
                })}
              </Gruppe>
            );
          })}
          {dager.length ? <Text style={[skrift.liten, s.hjelp]}>Trykk på en av dine egne føringer for å rette eller slette den.</Text> : null}
        </ScrollView>
      )}
      <FaneBunn tekst="Før timer" onPress={() => router.push({ pathname: "/ny-time", params: { ordre: id } })} />
    </View>
  );
}

const s = StyleSheet.create({
  fyll: { flex: 1 },
  liste: { paddingHorizontal: marg, paddingTop: 16, paddingBottom: 24, gap: 18 },
  hoyre: { flexDirection: "row", alignItems: "center", gap: 8 },
  timer: { fontSize: 17, fontWeight: "600", color: farge.tekst, ...tabellTall },
  notat: { fontSize: 15, color: farge.tekst, marginTop: 2, lineHeight: 20 },
  merke: { marginTop: 4 },
  hjelp: { paddingHorizontal: 4, marginTop: -8 },
});
