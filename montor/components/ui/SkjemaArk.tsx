import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from "react";
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions, type ScrollViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { farge, marg, radius, skrift, skyggeStor } from "@/lib/tema";

interface Props {
  /** Fra useArk() i skjermen. */
  ark: Ark;
  tittel: string;
  children: ReactNode;
  /** Fast knapperad nederst i arket (Lagre). Ligger over tastaturet. */
  bunn?: ReactNode;
  /** Arket fyller nesten hele skjermen (søk med treffliste). Ellers er det så høyt som innholdet. */
  full?: boolean;
  /** Noe er skrevet inn: trykk utenfor arket lukker ikke, så ingenting mistes ved et uhell. «Avbryt» lukker alltid. */
  ulagra?: boolean;
}

const VARIGHET = 220;
const nativ = Platform.OS !== "web";

export interface Ark {
  vis: Animated.Value;
  /** Arket har glidd helt opp. Først da kan et felt få fokus (se useFokusNaarAapen). */
  aapen: boolean;
  /** Lukker arket med animasjon og går tilbake til siden under. Brukes av Avbryt og etter Lagre. */
  lukk: () => void;
}

/** Tilstanden til arket. Ligger i skjermen så Lagre kan lukke det: `const ark = useArk(); … ark.lukk()`. */
export function useArk(): Ark {
  const router = useRouter();
  const [vis] = useState(() => new Animated.Value(0));
  const [aapen, setAapen] = useState(false);
  const lukker = useRef(false);

  useEffect(() => {
    Animated.timing(vis, { toValue: 1, duration: VARIGHET, useNativeDriver: nativ }).start(({ finished }) => {
      if (finished) setAapen(true);
    });
  }, [vis]);

  const lukk = useCallback(() => {
    if (lukker.current) return;
    lukker.current = true;
    Animated.timing(vis, { toValue: 0, duration: VARIGHET - 40, useNativeDriver: nativ }).start(() => {
      if (router.canGoBack()) router.back();
      else router.replace("/");
    });
  }, [router, vis]);

  return useMemo(() => ({ vis, aapen, lukk }), [vis, aapen, lukk]);
}

/**
 * Gir feltet fokus når arket har glidd helt opp (og igjen når `aktiv` blir sann).
 * Bruk dette i stedet for `autoFocus` i et ark: autoFocus gir fokus mens arket
 * ennå ligger under skjermkanten, og da ruller Safari hele siden for å vise
 * feltet — skjermen ble blank til man trykket en gang til. På telefon kommer
 * tastaturet nå også først når arket står stille.
 */
export function useFokusNaarAapen(ark: Ark, ref: RefObject<{ focus: () => void } | null>, aktiv = true) {
  useEffect(() => {
    if (!ark.aapen || !aktiv) return;
    const felt = ref.current as { focus: (valg?: { preventScroll?: boolean }) => void } | null;
    // På web er feltet et vanlig DOM-element, og preventScroll hindrer all rulling.
    felt?.focus(Platform.OS === "web" ? { preventScroll: true } : undefined);
  }, [ark.aapen, aktiv, ref]);
}

/**
 * Skjema som pop-up nederfra over siden man står på — før timer, materiell,
 * notat, endring. Skjermen er fortsatt en egen rute (så lenker, push og
 * timeforslag fra programmet virker som før), men vises som et ark over
 * ordren i stedet for en ny side. Ruten må ha `presentation: "transparentModal"`
 * og `animation: "none"` i stacken; arket animerer selv.
 *
 * Tastaturet: appen er edge-to-edge på Android, og da krymper ikke vinduet
 * når tastaturet kommer. KeyboardAvoidingView med «padding» på begge
 * plattformer skyver arket opp så feltene ikke havner under tastaturet.
 */
export function SkjemaArk({ ark, tittel, children, bunn, full, ulagra }: Props) {
  const inn = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { vis, lukk } = ark;

  // Litt av siden under skal alltid synes over arket, så det kjennes som en pop-up og ikke en ny side.
  const forskyv = vis.interpolate({ inputRange: [0, 1], outputRange: [height, 0] });

  return (
    <View style={s.fyll}>
      <Animated.View style={[StyleSheet.absoluteFill, s.bak, { opacity: vis }]}>
        <Pressable style={s.fyll} onPress={ulagra ? undefined : lukk} accessibilityLabel="Lukk" accessibilityRole="button" />
      </Animated.View>
      <KeyboardAvoidingView behavior="padding" style={[s.fyll, s.bunnstilt, { paddingTop: inn.top + Math.max(48, Math.round(height * 0.07)) }]}>
        <Animated.View style={[s.ark, full && s.arkFull, { transform: [{ translateY: forskyv }] }]}>
          <View style={s.haandtak} />
          <View style={s.hode}>
            <Pressable accessibilityRole="button" accessibilityLabel="Avbryt" hitSlop={12} onPress={lukk} style={s.avbryt}>
              <Text style={s.avbrytTekst}>Avbryt</Text>
            </Pressable>
            <Text style={s.tittel} numberOfLines={1} accessibilityRole="header">
              {tittel}
            </Text>
            <View style={s.avbryt} />
          </View>
          <View style={[s.innhold, full && s.innholdFull]}>{children}</View>
          {bunn ? <View style={[s.bunn, { paddingBottom: Math.max(inn.bottom, 12) }]}>{bunn}</View> : null}
        </Animated.View>
      </KeyboardAvoidingView>
    </View>
  );
}

/** Rullbart innhold i arket. Krymper når tastaturet tar plass, og lar knapper trykkes mens tastaturet er oppe. */
export function ArkInnhold({ contentContainerStyle, ...rest }: ScrollViewProps) {
  return <ScrollView style={s.rull} contentContainerStyle={[s.rullInnhold, contentContainerStyle]} keyboardShouldPersistTaps="handled" {...rest} />;
}

const s = StyleSheet.create({
  fyll: { flex: 1 },
  bunnstilt: { justifyContent: "flex-end", pointerEvents: "box-none" },
  bak: { backgroundColor: "rgba(0,0,0,0.32)" },
  ark: {
    flexShrink: 1,
    backgroundColor: farge.bakgrunn,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    paddingTop: 8,
    overflow: "hidden",
    ...skyggeStor,
  },
  arkFull: { flex: 1 },
  haandtak: { alignSelf: "center", width: 36, height: 5, borderRadius: 3, backgroundColor: farge.kantSterk },
  hode: { flexDirection: "row", alignItems: "center", paddingHorizontal: marg, paddingTop: 6, paddingBottom: 8, gap: 8 },
  avbryt: { minWidth: 72, minHeight: 36, justifyContent: "center" },
  avbrytTekst: { fontSize: 17, color: farge.aksent, letterSpacing: -0.2 },
  tittel: { ...skrift.overskrift, flex: 1, textAlign: "center" },
  innhold: { flexShrink: 1 },
  innholdFull: { flex: 1 },
  rull: { flexGrow: 0 },
  rullInnhold: { paddingHorizontal: marg, paddingTop: 4, paddingBottom: 20 },
  bunn: { paddingHorizontal: marg, paddingTop: 10, gap: 2, backgroundColor: farge.bakgrunn, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: farge.kantSterk },
});
