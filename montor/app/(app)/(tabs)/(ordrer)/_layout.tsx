import { FaneStack } from "@/components/FaneStack";

/** Lander en lenke eller et push-trykk på en ordre i denne fanen, ligger ordrelista under, så tilbakepila finnes. */
export const unstable_settings = { anchor: "ordrer/index" };

export default function OrdrerLayout() {
  return <FaneStack forste="ordrer/index" tilbake="Ordrer" />;
}
