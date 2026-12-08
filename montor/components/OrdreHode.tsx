import { createContext, useCallback, useContext, useRef, useState } from "react";
import { Linking, Platform, Pressable, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native";
import { OfflineBanner } from "@/components/Offline";
import { Banner, Ikon, Knapp, Sheet, StatusPille, UtboksMerke, type IkonNavn } from "@/components/ui";
import { feilTekst } from "@/lib/api";
import { kvitter } from "@/lib/kvittering";
import { useOrdreMedUtboks } from "@/lib/sporringar";
import { farge, skrift, tabellTall, trykk } from "@/lib/tema";
import { alle, leggTil, slett } from "@/lib/utboks/db";
import { kjoer } from "@/lib/utboks/motor";

/** Så lenge «Ferdig» venter i utboksen før den sendes — litt lenger enn kvitteringen med «Angre» står. */
const ANGRE_MS = 7000;

// --- hodet krymper når fanen under rulles ---------------------------------

type Settar = (fane: string, rullet: boolean) => void;
export const RullKontekst = createContext<Settar | null>(null);

/** Så mye høyere lista blir når hodet krymper (litt i overkant). */
const KRYMP_PX = 160;

/**
 * onScroll for en fane på ordren: rulles den ned, krymper hodet til én
 * linje; tilbake på toppen kommer hele hodet igjen. To terskler, så hodet
 * ikke blafrer når innholdet flytter seg idet hodet endrer høyde.
 *
 * Hodet krymper bare når lista er så lang at den fortsatt kan rulles etter
 * at den har fått plassen. Ellers fikk en kort liste plass til alt, ble
 * stående rullet litt ned uten å kunne rulles, og hodet kom aldri tilbake.
 * Av samme grunn kommer hodet tilbake når lista ikke lenger kan rulles.
 */
export function useRullHode(fane: string) {
  const sett = useContext(RullKontekst);
  return useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
      const y = contentOffset.y;
      const kanRulle = contentSize.height - layoutMeasurement.height;
      if (y <= 4 || kanRulle <= 4) sett?.(fane, false);
      else if (y > 48 && kanRulle > KRYMP_PX) sett?.(fane, true);
    },
    [sett, fane],
  );
}

/** Holder rede på hvilke faner som er rullet ned. Ordre-layouten eier den. */
export function useRulletePerFane() {
  const [rullet, setRullet] = useState<Record<string, boolean>>({});
  const sett = useCallback<Settar>((fane, r) => setRullet((g) => (!!g[fane] === r ? g : { ...g, [fane]: r })), []);
  return { rullet, sett };
}

function IkonKnapp({ ikon, tekst, onPress }: { ikon: IkonNavn; tekst: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={tekst} onPress={onPress} style={({ pressed }) => [s.ikonKnapp, pressed && s.ikonKnappTrykket]}>
      <Ikon navn={ikon} storleik={20} farge={farge.aksent} />
    </Pressable>
  );
}

/**
 * Hva, hvem og hvor — og knappene montøren trenger med én hånd: ring, kart
 * og neste steg på jobben. Bare «Start jobben» og «Ferdig»; avbryt og åpne
 * igjen gjøres på kontoret. «Ferdig» er der også før jobben er startet —
 * en liten jobb gjøres ofte på ett besøk. Kontoret ser ferdige ordrer i
 * lista «Klare til fakturering».
 *
 * Hodet skal ta lite plass: Ring og Kart er ikonknapper på linja øverst, og
 * når fanen under rulles, krymper hodet til status og tittel (kompakt).
 * «Ferdig» er en dempet knapp med bekreftelse, og sendes først etter noen
 * sekunder, så den kan angres fra kvitteringen.
 */
export function OrdreHode({ id, kompakt = false }: { id: string; kompakt?: boolean }) {
  const { sammenslaatt, error, data, refetch } = useOrdreMedUtboks(id);
  const ordre = sammenslaatt.ordre;
  const [spoerFerdig, setSpoerFerdig] = useState(false);
  // Sperre mot dobbelttrykk i arket: to statusrader ville gitt en feilet rad i utboksen.
  const ferdigSendt = useRef(false);

  const ring = () => {
    if (ordre?.customer_phone) Linking.openURL(`tel:${ordre.customer_phone.replace(/\s/g, "")}`);
  };

  const kart = () => {
    if (!ordre?.site_address) return;
    const q = encodeURIComponent(ordre.site_address);
    Linking.openURL(Platform.OS === "ios" ? `maps:?q=${q}` : Platform.OS === "android" ? `geo:0,0?q=${q}` : `https://maps.apple.com/?q=${q}`);
  };

  const start = async () => {
    await leggTil({ ordre_id: id, type: "status", payload: { status: "paagaar" } });
    kvitter("Jobben er startet");
    kjoer();
  };

  const ferdig = async () => {
    if (ferdigSendt.current) return;
    ferdigSendt.current = true;
    setSpoerFerdig(false);
    const rad = await leggTil({ ordre_id: id, type: "status", payload: { status: "ferdig" }, vent_ms: ANGRE_MS });
    kjoer();
    kvitter("Merket som ferdig", {
      tekst: "Angre",
      onPress: async () => {
        const naa = (await alle()).find((r) => r.id === rad.id);
        if (naa && naa.status === "venter") {
          await slett(rad.id);
          ferdigSendt.current = false;
          kvitter("Angret");
        } else {
          kvitter("For sent å angre. Be kontoret åpne ordren igjen.");
        }
      },
    });
  };

  const kanStarte = sammenslaatt.lovlege_overgangar.includes("paagaar") && ordre?.status === "opna";
  const kanFerdig = sammenslaatt.lovlege_overgangar.includes("ferdig");

  return (
    <View style={s.wrap}>
      <OfflineBanner />
      {error && !data ? <Banner tekst={feilTekst(error)} handling="Prøv igjen" onHandling={() => refetch()} /> : null}
      {ordre ? (
        <>
          <View style={s.rad}>
            <StatusPille status={ordre.status} />
            <UtboksMerke rad={sammenslaatt.ventendeStatus ?? undefined} />
            {kompakt ? (
              <Text style={[skrift.overskrift, s.fyll]} numberOfLines={1}>
                {ordre.title}
              </Text>
            ) : (
              <Text style={[skrift.under, tabellTall, s.fyll]} numberOfLines={1}>
                #{ordre.order_no} · {ordre.customer_name}
              </Text>
            )}
            {ordre.customer_phone ? <IkonKnapp ikon="call" tekst="Ring kunden" onPress={ring} /> : null}
            {ordre.site_address ? <IkonKnapp ikon="navigate" tekst="Vis i kart" onPress={kart} /> : null}
          </View>
          {kompakt ? null : (
            <>
              <Text style={skrift.tittel} numberOfLines={2}>
                {ordre.title}
              </Text>
              {ordre.site_address ? (
                <Text style={skrift.under} numberOfLines={1}>
                  {ordre.site_address}
                </Text>
              ) : null}
              {kanStarte || kanFerdig ? (
                <View style={s.steg}>
                  {kanStarte ? <Knapp tekst="Start jobben" ikon="play" variant="tonet" onPress={start} style={s.fyll} /> : null}
                  {kanFerdig ? <Knapp tekst="Merk ferdig" ikon="checkmark" variant="sekundaer" onPress={() => {
                        ferdigSendt.current = false;
                        setSpoerFerdig(true);
                      }}
                    /> : null}
                </View>
              ) : null}
            </>
          )}
        </>
      ) : null}

      <Sheet synlig={spoerFerdig} onLukk={() => setSpoerFerdig(false)} tittel="Er jobben ferdig?" under={ordre ? `#${ordre.order_no} · ${ordre.title}` : undefined}>
        <Text style={skrift.kropp}>Ordren havner hos kontoret som klar til fakturering. Du kan fortsatt føre timer og materiell på den.</Text>
        <View style={s.arkKnapper}>
          <Knapp tekst="Ja, jobben er ferdig" stor onPress={ferdig} />
          <Knapp tekst="Avbryt" variant="sekundaer" stor onPress={() => setSpoerFerdig(false)} />
        </View>
      </Sheet>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { gap: 4 },
  rad: { flexDirection: "row", alignItems: "center", gap: 8 },
  fyll: { flex: 1 },
  steg: { flexDirection: "row", gap: 8, marginTop: 6 },
  ikonKnapp: { width: trykk.minste, height: trykk.minste - 8, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: farge.aksentMyk },
  ikonKnappTrykket: { opacity: 0.6 },
  arkKnapper: { gap: 8, marginTop: 8 },
});
