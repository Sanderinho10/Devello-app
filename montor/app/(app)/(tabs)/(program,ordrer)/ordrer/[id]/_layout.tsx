import { Stack, Tabs } from "expo-router";
import { StyleSheet, View } from "react-native";
import { OrdreHode, RullKontekst, useRulletePerFane } from "@/components/OrdreHode";
import { Faner } from "@/components/ui";
import { tall } from "@/lib/format";
import { useOrdreMedUtboks } from "@/lib/sporringar";
import { farge, marg } from "@/lib/tema";
import { useOrdreId } from "@/lib/useOrdreId";

type Fane = "jobben" | "timer" | "materiell" | "notater";

/**
 * Én ordre: hodet øverst, så fanene Tilbud · Timer · Materiell · Notater som
 * i Go — tekst på rad med strek under den aktive. Tabs-navigatoren holder
 * fanene i live; den innebygde fanelinja er skrudd av og erstattet av vår
 * egen.
 *
 * Første fane er jobben: beskrivelsen og tilbudet kunden sa ja til. Den
 * heter «Tilbud» når ordren har et, ellers «Jobben». En ordre som ikke er
 * startet åpner der, så montøren leser jobben først; en som pågår åpner i
 * Timer (se ordreSti i lib/varselMaal.ts).
 */
export default function OrdreLayout() {
  const id = useOrdreId();
  const { sammenslaatt } = useOrdreMedUtboks(id);
  const tittel = sammenslaatt.ordre ? `Ordre #${sammenslaatt.ordre.order_no}` : "Ordre";
  const aktive = sammenslaatt.materiell.filter((m) => !m.replaced_by).length;
  // Summen av timene, ikke antall føringer: «Timer 3» ble lest som tre timer.
  const sumTimer = sammenslaatt.timer.reduce((n, t) => n + t.hours, 0);
  const { rullet, sett } = useRulletePerFane();

  return (
    <RullKontekst.Provider value={sett}>
      <Stack.Screen options={{ title: tittel }} />
      <Tabs
        tabBar={() => null}
        screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: farge.bakgrunn } }}
        layout={({ children, state, navigation }) => {
          const aktiv = state.routes[state.index]?.name as Fane;
          return (
            <View style={s.fyll}>
              <View style={s.hode}>
                <OrdreHode id={id} kompakt={!!rullet[aktiv]} />
                <Faner
                  valg={[
                    { verdi: "jobben", tekst: sammenslaatt.tilbud ? "Tilbud" : "Jobben" },
                    { verdi: "timer", tekst: "Timer", tal: sumTimer ? `${tall(Math.round(sumTimer * 10) / 10, 1)} t` : undefined },
                    { verdi: "materiell", tekst: "Materiell", tal: aktive },
                    { verdi: "notater", tekst: "Notater", tal: sammenslaatt.notat.length },
                  ]}
                  verdi={aktiv}
                  onChange={(navn) => navigation.navigate(navn, { id })}
                />
              </View>
              <View style={s.fyll}>{children}</View>
            </View>
          );
        }}
      >
        <Tabs.Screen name="jobben" options={{ title: "Tilbud" }} />
        <Tabs.Screen name="timer" options={{ title: "Timer" }} />
        <Tabs.Screen name="materiell" options={{ title: "Materiell" }} />
        <Tabs.Screen name="notater" options={{ title: "Notater" }} />
      </Tabs>
    </RullKontekst.Provider>
  );
}

const s = StyleSheet.create({
  fyll: { flex: 1, backgroundColor: farge.bakgrunn },
  hode: { paddingHorizontal: marg, paddingTop: 4, gap: 6 },
});
