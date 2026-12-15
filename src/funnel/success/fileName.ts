import { householdName } from "../pdf/content";

/** "The-Jansen-household-Red-Folder.pdf" */
export function pdfFileName(firstPersonName: string): string {
  const name = householdName(firstPersonName).replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `${name}-Red-Folder.pdf`;
}
