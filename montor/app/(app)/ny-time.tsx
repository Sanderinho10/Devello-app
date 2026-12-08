import { useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { ArkInnhold, Banner, Chip, Felt, Gruppe, Knapp, Rad, Sheet, SkjemaArk, Stepper, useArk } from "@/components/ui";
import { api, feilTekst, NettFeil } from "@/lib/api";
import { fraIsoDato, isoDato, kortDato, tall } from "@/lib/format";
import { kvitter } from "@/lib/kvittering";
import { useInvaliderTimer, useMeg, useOrdrar, useOrdre, useTimeforslag } from "@/lib/sporringar";
import { farge, skrift, tabellTall } from "@/lib/tema";
import { lesSist, noterBrukt, sorterEtterSist } from "@/lib/timetypeSist";
import { leggTil, rettPayload, slett as slettUtboks, useUtboks } from "@/lib/utboks/db";
import { kjoer } from "@/lib/utboks/motor";
import type { TimePayload } from "@/lib/utboks/typer";

const HURTIG = [1, 2, 4, 7.5];
const UKEDAG = ["søndag", "mandag", "tirsdag", "onsdag", "torsdag", "fredag", "lørdag"];

/**
 * Ny timeføring på under ti sekunder: dato → timetype → timer → notat → Lagre.
 * Alt havner i utboksen; raden vises i lista med en gang.
 *
 * Parametre: ordre (påkrevd), og fra et timeforslag i programmet også
 * dato, timar og timetype — da er skjemaet ferdig utfylt.
 *
 * Retting av en føring bruker det samme skjemaet: med id (serverraden) eller
 * utboks (rad som ikke er sendt) i tillegg, og typenavn og notat. En rad i
 * utboksen rettes lokalt; en serverrad rettes med PATCH og trenger dekning.
 */
export default function NyTime() {
  const p = useLocalSearchParams<{
    ordre: string;
    dato?: string;
    timar?: string;
    timetype?: string;
    id?: string;
    utboks?: string;
    typenavn?: string;
    notat?: string;
  }>();
  const ordreId = p.ordre ?? "";
  const retter = !!(p.id || p.utboks);
  const utboksId = p.utboks ? Number(p.utboks) : null;
  const invaliderTimer = useInvaliderTimer();
  const utboks = useUtboks();
  const ark = useArk();
  const meg = useMeg().data;
  const iListe = useOrdrar().data?.find((o) => o.id === ordreId);
  const ordre = useOrdre(ordreId).data?.ordre;
  const ordreTekst = iListe ?? ordre;

  const iDag = useMemo(() => new Date(), []);
  const iGaar = useMemo(() => {
    const d = new Date(iDag);
    d.setDate(d.getDate() - 1);
    return d;
  }, [iDag]);

  const [datoValgt, setDato] = useState<Date>(() => (p.dato && fraIsoDato(p.dato)) || iDag);
  const [velgerDato, setVelgerDato] = useState(false);
  const [valgtTimetypeId, setTimetypeId] = useState<string | null>(p.timetype || null);
  const [timerValgt, setTimer] = useState(() => {
    const n = p.timar ? Number(p.timar) : 0;
    return Number.isFinite(n) && n > 0 && n <= 24 ? n : 0;
  });
  const [notat, setNotat] = useState(p.notat ?? "");
  // Det skjemaet åpnet med (også et ferdig utfylt timeforslag). Er noe endret fra dette, lukker ikke trykk utenfor arket.
  const [start] = useState(() => ({ dato: isoDato(datoValgt), timer: timerValgt, timetype: valgtTimetypeId, notat: p.notat ?? "" }));
  const [sist, setSist] = useState<string[]>([]);
  const [feil, setFeil] = useState<string | null>(null);
  const [lagrer, setLagrer] = useState(false);
  const [bekreftSlett, setBekreftSlett] = useState(false);
  // Timene fra kalenderen (timeforslaget) fylles inn til montøren endrer tallet selv.
  const forslag = useTimeforslag().data;
  const [rortTimer, setRortTimer] = useState(false);
  const velgTimer = (n: number) => {
    setRortTimer(true);
    setTimer(n);
  };
  const forslagTimer = useMemo(() => {
    if (retter || p.timar) return null;
    const f = forslag?.find((x) => x.order.id === ordreId && x.work_date === isoDato(datoValgt));
    return f && f.timar > 0 && f.timar <= 24 ? f.timar : null;
  }, [forslag, ordreId, datoValgt, retter, p.timar]);
  const timer = rortTimer || forslagTimer === null ? timerValgt : forslagTimer;
  const [sletter, setSletter] = useState(false);

  useEffect(() => {
    if (meg) lesSist(meg.user.id).then(setSist);
  }, [meg]);

  // Timetypen kontoret har satt (elektriker/lærling) står først og er valgt.
  // Serveren har alt tatt de andre ansattes standarder ut av lista, så
  // montøren kan bare legge til tillegg som overtid og kjøring.
  const standardId = meg?.user.standard_timetype_id ?? null;
  const timetyper = useMemo(() => {
    const sortert = sorterEtterSist(meg?.timetyper ?? [], sist);
    const standard = sortert.find((t) => t.id === standardId);
    const liste = standard ? [standard, ...sortert.filter((t) => t !== standard)] : sortert;
    // Ved retting: føringens egen timetype står først, også om den ikke er
    // blant de montøren kan velge selv (satt av kontoret, eller endret siden).
    if (retter && p.timetype && !liste.some((t) => t.id === p.timetype)) {
      return [{ id: p.timetype, name: p.typenavn || "Nåværende timetype", unit_price: 0, ukjent: true }, ...liste];
    }
    return liste;
  }, [meg, sist, standardId, retter, p.timetype, p.typenavn]);
  // Standarden (ellers sist brukte eller første) er valgt til montøren trykker på en annen.
  const timetypeId = timetyper.some((t) => t.id === valgtTimetypeId) ? valgtTimetypeId : (timetyper[0]?.id ?? null);

  const erIDag = isoDato(datoValgt) === isoDato(iDag);
  const erIGaar = isoDato(datoValgt) === isoDato(iGaar);

  const gyldig = timer > 0 && timer <= 24 && !!timetypeId;

  const rett = async () => {
    const timetype = timetyper.find((t) => t.id === timetypeId);
    if (!timetype) return setFeil("Velg en timetype.");
    setLagrer(true);
    setFeil(null);
    try {
      const dato = isoDato(datoValgt);
      const nyttNotat = notat.trim() || null;
      if (utboksId !== null) {
        const rad = utboks.find((r) => r.id === utboksId);
        const gammel: Partial<TimePayload> = rad ? (JSON.parse(rad.payload) as TimePayload) : {};
        const payload: TimePayload = {
          work_date: dato,
          price_item_id: timetype.id,
          hours: timer,
          note: nyttNotat,
          time_type_name: timetype.name,
          unit_price: "ukjent" in timetype ? Number(gammel.unit_price ?? 0) : timetype.unit_price,
        };
        await rettPayload(utboksId, payload);
        kjoer();
      } else {
        // Bare det som er endret, så serveren ikke rører resten.
        const endringer: Record<string, unknown> = {};
        if (dato !== start.dato) endringer.work_date = dato;
        if (timer !== start.timer) endringer.hours = timer;
        if ((nyttNotat ?? "") !== start.notat.trim()) endringer.note = nyttNotat;
        if (timetype.id !== start.timetype && !("ukjent" in timetype)) endringer.price_item_id = timetype.id;
        if (Object.keys(endringer).length) {
          await api(`/api/orders/${encodeURIComponent(ordreId)}/timer/${encodeURIComponent(p.id ?? "")}`, { method: "PATCH", body: endringer });
          invaliderTimer(ordreId);
        }
      }
      ark.lukk();
      kvitter("Timeføringen er rettet");
    } catch (e) {
      setFeil(e instanceof NettFeil ? "Ingen dekning. Rettingen kan bare lagres når du har nett." : feilTekst(e));
      setLagrer(false);
    }
  };

  const slett = async () => {
    setSletter(true);
    setFeil(null);
    try {
      if (utboksId !== null) await slettUtboks(utboksId);
      else {
        await api(`/api/orders/${encodeURIComponent(ordreId)}/timer/${encodeURIComponent(p.id ?? "")}`, { method: "DELETE" });
        invaliderTimer(ordreId);
      }
      ark.lukk();
      kvitter("Timeføringen er slettet");
    } catch (e) {
      setFeil(e instanceof NettFeil ? "Ingen dekning. Prøv igjen når du har nett." : feilTekst(e));
      setSletter(false);
      setBekreftSlett(false);
    }
  };

  const lagre = async () => {
    const timetype = timetyper.find((t) => t.id === timetypeId);
    if (!timetype) return setFeil("Velg en timetype.");
    if (timer <= 0) return setFeil("Velg hvor mange timer — bruk + eller et av hurtigvalgene.");
    if (timer > 24) return setFeil("Timer må være mellom 0 og 24.");
    if (retter) return rett();
    setLagrer(true);
    try {
      await leggTil({
        ordre_id: ordreId,
        type: "time",
        payload: {
          work_date: isoDato(datoValgt),
          price_item_id: timetype.id,
          hours: timer,
          note: notat.trim() || null,
          time_type_name: timetype.name,
          unit_price: timetype.unit_price,
        },
      });
      if (meg) noterBrukt(meg.user.id, timetype.id);
      kjoer();
      ark.lukk();
      kvitter(`${tall(timer)} t lagret`);
    } catch (e) {
      setFeil(e instanceof Error ? e.message : "Kunne ikke lagre.");
      setLagrer(false);
    }
  };

  const sisteDager = useMemo(() => {
    const ut: Date[] = [];
    for (let i = 0; i < 30; i++) {
      const d = new Date(iDag);
      d.setDate(d.getDate() - i);
      ut.push(d);
    }
    return ut;
  }, [iDag]);

  return (
    <SkjemaArk
      ark={ark}
      tittel={retter ? "Rett timer" : "Før timer"}
      ulagra={notat.trim() !== start.notat.trim() || (timer !== start.timer && timer !== forslagTimer) || isoDato(datoValgt) !== start.dato || valgtTimetypeId !== start.timetype}
      bunn={<Knapp tekst={retter ? "Lagre endringen" : "Lagre"} stor onPress={lagre} laster={lagrer} deaktivert={!timetyper.length || !gyldig || sletter} />}
    >
      <ArkInnhold contentContainerStyle={s.innhold}>
        {ordreTekst ? (
          <Text style={[skrift.under, tabellTall]} numberOfLines={1}>
            #{ordreTekst.order_no} · {ordreTekst.title}
          </Text>
        ) : null}
        {feil ? <Banner tekst={feil} /> : null}

        <View style={s.del}>
          <Text style={skrift.etikett}>Dato</Text>
          <View style={s.chips}>
            <Chip tekst="I dag" valgt={erIDag} onPress={() => setDato(iDag)} />
            <Chip tekst="I går" valgt={erIGaar} onPress={() => setDato(iGaar)} />
            <Chip tekst={erIDag || erIGaar ? "Annen dag" : kortDato(datoValgt)} valgt={!erIDag && !erIGaar} onPress={() => setVelgerDato(true)} />
          </View>
        </View>

        <View style={s.del}>
          <Text style={skrift.etikett}>Timetype</Text>
          {timetyper.length ? (
            <View style={s.chips}>
              {timetyper.map((t) => (
                <Chip key={t.id} tekst={t.name} valgt={t.id === timetypeId} onPress={() => setTimetypeId(t.id)} />
              ))}
            </View>
          ) : (
            <Banner slag="info" tekst="Selskapet har ingen timetyper i timeprislisten. Kontoret må legge inn en." />
          )}
          {timetyper.some((t) => t.id === standardId) ? (
            <Text style={skrift.under}>{timetyper[0].name} er satt av kontoret.</Text>
          ) : null}
        </View>

        <View style={s.del}>
          <Text style={skrift.etikett}>Timer</Text>
          {forslagTimer !== null && timer === forslagTimer && !rortTimer ? <Text style={skrift.under}>Fra kalenderen. Juster om du tok pause.</Text> : null}
          {timer <= 0 ? <Text style={skrift.under}>Velg hvor mange timer med + eller et hurtigvalg.</Text> : null}
          <View style={s.tallKort}>
            <Stepper verdi={timer} onChange={velgTimer} steg={0.5} enhet="t" />
            <View style={s.hurtig}>
              {HURTIG.map((h) => (
                <View key={h} style={s.hurtigChip}>
                  <Chip tekst={tall(h)} valgt={timer === h} onPress={() => velgTimer(h)} />
                </View>
              ))}
            </View>
          </View>
        </View>

        <Felt etikett="Notat (valgfritt)" value={notat} onChangeText={setNotat} placeholder="Hva ble gjort" multiline style={s.notat} />

        {retter ? (
          bekreftSlett ? (
            <View style={s.slett}>
              <Text style={skrift.under}>Slette føringen? Det kan ikke angres.</Text>
              <Knapp tekst="Ja, slett" variant="fare" stor onPress={slett} laster={sletter} />
              <Knapp tekst="Behold" variant="sekundaer" stor onPress={() => setBekreftSlett(false)} />
            </View>
          ) : (
            <View style={s.slett}>
              <Knapp tekst="Slett timeføringen" variant="fare" onPress={() => setBekreftSlett(true)} deaktivert={lagrer} />
            </View>
          )
        ) : null}
      </ArkInnhold>

      <Sheet synlig={velgerDato} onLukk={() => setVelgerDato(false)} tittel="Velg dag">
        <ScrollView style={s.dagListe}>
          <Gruppe>
            {sisteDager.map((d) => {
              const valgt = isoDato(d) === isoDato(datoValgt);
              return (
                <Rad
                  key={isoDato(d)}
                  onPress={() => {
                    setDato(d);
                    setVelgerDato(false);
                  }}
                  hoyre={valgt ? <Text style={s.valgt}>Valgt</Text> : undefined}
                >
                  <Text style={[skrift.kropp, valgt && s.valgtTekst]}>
                    {UKEDAG[d.getDay()]} {kortDato(d)}
                  </Text>
                </Rad>
              );
            })}
          </Gruppe>
        </ScrollView>
      </Sheet>
    </SkjemaArk>
  );
}

const s = StyleSheet.create({
  innhold: { gap: 16 },
  del: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tallKort: { backgroundColor: farge.flate, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: farge.kant, padding: 14, gap: 14 },
  hurtig: { flexDirection: "row", gap: 8 },
  hurtigChip: { flex: 1 },
  notat: { minHeight: 88 },
  dagListe: { maxHeight: 420 },
  valgt: { fontSize: 15, fontWeight: "600", color: farge.aksent },
  valgtTekst: { color: farge.aksent, fontWeight: "600" },
  slett: { gap: 8, marginTop: 8 },
});
