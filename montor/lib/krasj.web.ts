import type { ComponentType } from "react";
/** Nettleserdemoen har ikke krasjrapportering. */
export const krasjPaa = false;
export function settKrasjBruker(_id: string | null) {}
export const medKrasjrapport = (k: ComponentType<Record<string, unknown>>) => k;
