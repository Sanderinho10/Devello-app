import { FaneStack } from "@/components/FaneStack";

/** Åpnes en ordre rett fra et varsel, ligger ordrelista under, så tilbakepila finnes. */
export const unstable_settings = { initialRouteName: "ordrer/index" };

export default function OrdrerLayout() {
  return <FaneStack forste="ordrer/index" tilbake="Ordrer" />;
}
