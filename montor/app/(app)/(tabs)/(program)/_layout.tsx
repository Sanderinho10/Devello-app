import { FaneStack } from "@/components/FaneStack";

export const unstable_settings = { initialRouteName: "index" };

export default function ProgramLayout() {
  return <FaneStack forste="index" tilbake="Program" />;
}
