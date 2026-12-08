import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { skjulKvittering, useKvittering } from "@/lib/kvittering";
import { farge, radius, skyggeStor } from "@/lib/tema";
import { Ikon } from "./Ikon";

/**
 * «7,5 t lagret» — står øverst i to sekunder når noe er lagt i utboksen. Øverst, så den aldri dekker knappene.
 * Med en handling («Angre») står den i seks sekunder, og bare knappen tar imot trykk.
 */
export function Kvittering() {
  const k = useKvittering();
  const inn = useSafeAreaInsets();
  if (!k) return null;
  return (
    <View style={[s.wrap, { top: inn.top + 8 }]} pointerEvents="box-none">
      <View style={s.boble} accessibilityRole="alert" accessibilityLiveRegion="polite" pointerEvents={k.handling ? "box-none" : "none"}>
        <Ikon navn="checkmark-circle" storleik={20} farge="#30d158" />
        <Text style={s.tekst}>{k.tekst}</Text>
        {k.handling ? (
          <Pressable
            accessibilityRole="button"
            hitSlop={12}
            onPress={() => {
              const h = k.handling;
              skjulKvittering();
              h?.onPress();
            }}
            style={({ pressed }) => [s.handling, pressed && s.trykket]}
          >
            <Text style={s.handlingTekst}>{k.handling.tekst}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { position: "absolute", left: 0, right: 0, alignItems: "center", zIndex: 100 },
  boble: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: radius.kapsel,
    backgroundColor: "rgba(29, 29, 31, 0.94)",
    ...skyggeStor,
  },
  tekst: { color: farge.hvit, fontSize: 15, fontWeight: "600", letterSpacing: -0.1 },
  handling: { marginLeft: 6, paddingHorizontal: 12, paddingVertical: 6, borderRadius: radius.kapsel, backgroundColor: "rgba(255, 255, 255, 0.16)" },
  trykket: { backgroundColor: "rgba(255, 255, 255, 0.28)" },
  handlingTekst: { color: "#64d2ff", fontSize: 15, fontWeight: "700" },
});
