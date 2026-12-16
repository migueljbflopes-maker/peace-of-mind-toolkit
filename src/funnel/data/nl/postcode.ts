/**
 * The Netherlands' local data (Red Folder v2, V2-3) without the data itself:
 * types and pure helpers, safe to import from the funnel UI. The data file
 * (regions.json) is only imported by ./regions, which only the PDF code
 * loads, so it stays in the lazy PDF chunk.
 */
export interface Frequency {
  /** Transmitter location or official zone, as the source names it. */
  place: string;
  mhz: string;
}

export interface CalamityBroadcaster {
  name: string;
  frequencies: Frequency[];
  sourceUrl: string;
  frequencySourceUrl: string;
  checkedOn: string;
}

export interface SafetyRegion {
  name: string;
  regionUrl: string;
  sourceUrl: string;
  checkedOn: string;
  calamiteitenzender?: CalamityBroadcaster;
}

/** Only four digits count as a postcode here. */
export const isPostcode4 = (value: string) => /^\d{4}$/.test(value.trim());

/**
 * A Dutch postcode in a free-text address ("3581 AB Utrecht" → "3581"), to
 * suggest in the postcode field. Worked out on the device.
 */
export function postcodeFromAddress(address: string): string {
  const m = /\b([1-9]\d{3})\s?[A-Z]{2}\b/.exec(address);
  return m ? m[1] : "";
}

/** "FM 92.2 Jirnsum · 92.5 Smilde": the official list, never one frequency picked for the address. */
export function frequencyList(radio: CalamityBroadcaster): string {
  return `FM ${radio.frequencies.map((f) => `${f.mhz} ${f.place}`).join(" · ")}`;
}
