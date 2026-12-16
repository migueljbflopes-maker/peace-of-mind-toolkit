import data from "./regions.json";
import { isPostcode4, type SafetyRegion } from "./postcode";

export * from "./postcode";

/**
 * Local data for the Netherlands (Red Folder v2, V2-3): postcode (4 digits) to
 * veiligheidsregio, and per region its website and calamity broadcaster.
 * Bundled with the PDF code; looked up on the device, never fetched. A record
 * without a source is not in the file (docs/red-folder-v2-plan.md, V2-3).
 */
interface RegionsFile {
  checkedOn: string;
  regions: Record<string, SafetyRegion>;
  postcodes: Record<string, string>;
}

const FILE = data as unknown as RegionsFile;

/** "YYYY-MM", printed in the NL footer as "Local data checked". */
export const LOCAL_DATA_CHECKED = FILE.checkedOn;

export const SAFETY_REGIONS: Readonly<Record<string, SafetyRegion>> = FILE.regions;

/** The region for a 4-digit postcode, or null when it is empty, malformed or unknown. */
export function regionForPostcode(postcode: string, postcodes: Readonly<Record<string, string>> = FILE.postcodes): SafetyRegion | null {
  const pc = postcode.trim();
  if (!isPostcode4(pc)) return null;
  const id = postcodes[pc];
  return id ? FILE.regions[id] ?? null : null;
}
