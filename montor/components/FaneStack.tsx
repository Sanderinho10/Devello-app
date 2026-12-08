import { Stack } from "expo-router";
import { farge } from "@/lib/tema";

/**
 * Stacken i fanene Program og Ordrer. Ordren (`ordrer/[id]`) er en delt rute
 * — mappen `(program,ordrer)` — og finnes i begge stackene. Åpnes den fra
 * programmet, legges den oppå programmet; fra ordrelista oppå lista. Da fører
 * tilbake alltid til skjermen man kom fra, og to ordre åpnet fra hver sin
 * fane havner aldri oppå hverandre.
 *
 * `forste` er skjermen nederst i stacken: den hodeløse lista fanen viser.
 * `tilbake` er teksten ved tilbakepila på iOS.
 */
export function FaneStack({ forste, tilbake }: { forste: string; tilbake: string }) {
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: farge.bakgrunn },
        headerShadowVisible: false,
        headerTintColor: farge.aksent,
        headerTitleStyle: { color: farge.tekst, fontWeight: "600" },
        headerBackTitle: tilbake,
        contentStyle: { backgroundColor: farge.bakgrunn },
      }}
    >
      <Stack.Screen name={forste} options={{ headerShown: false }} />
      <Stack.Screen name="ordrer/[id]" options={{ title: "Ordre" }} />
    </Stack>
  );
}
