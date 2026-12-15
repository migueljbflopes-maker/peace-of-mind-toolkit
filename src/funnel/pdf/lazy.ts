import type { RedFolderInput } from "./redFolderPdf";

/**
 * Builds the Red Folder PDF on demand. jsPDF and the embedded fonts load
 * only here, in their own chunk, so they never weigh on the landing page.
 * Everything happens in this browser.
 */
export async function buildRedFolderBlob(input: RedFolderInput): Promise<Blob> {
  const { buildRedFolderPdf } = await import("./redFolderPdf");
  return buildRedFolderPdf(input).output("blob");
}
