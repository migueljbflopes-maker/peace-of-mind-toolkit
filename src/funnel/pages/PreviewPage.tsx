import { useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { Lock, ShieldCheck } from "lucide-react";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { PRICE_LABEL } from "@/config/pricing";
import { FLAGS } from "@/config/flags";
import { MOCKUP_PAGES } from "@/components/RedFolderMockup";
import { loadFolder } from "../folderStorage";
import { loadCheck } from "../storage";
import { isCheckComplete } from "../householdCheck";
import { startCheckout } from "../leads";
import { SECTION_TITLES } from "../pdf/content";
import { PageOne } from "../preview/PageOne";
import { FOLDER_PATH, START_PATH } from "../paths";

export const CHECKOUT_LABEL = `Download my Red Folder — ${PRICE_LABEL}`;
export const GUARANTEE = "14-day refund, no questions.";

type State = "idle" | "opening" | "failed";

function Heading() {
  return (
    <>
      <h1 className="text-2xl md:text-4xl font-bold text-foreground tracking-tight">Your Red Folder is ready.</h1>
      <p className="text-lg text-muted-foreground mt-2 md:mt-3">Download the clean, printable PDF for {PRICE_LABEL} — once.</p>
    </>
  );
}

/**
 * /preview (docs/BOARD_DECISIONS.md 3.4): page 1 drawn from the visitor's
 * own answers; pages 2–6 blurred with a PREVIEW mark, using the fictional
 * example's images (approved hybrid preview). Then the checkout.
 */
export default function PreviewPage({ checkoutEnabled = FLAGS.redFolderCheckout }: { checkoutEnabled?: boolean } = {}) {
  const [params] = useSearchParams();
  const [check] = useState(loadCheck);
  const [folder] = useState(loadFolder);
  const [updatedAt] = useState(() => new Date());
  const [state, setState] = useState<State>("idle");

  if (!isCheckComplete(check)) return <Navigate to={START_PATH} replace />;
  if (!folder) return <Navigate to={FOLDER_PATH} replace />;

  const checkout = async () => {
    if (!checkoutEnabled) return;
    setState("opening");
    const result = await startCheckout();
    if (result.ok) window.location.assign(result.url);
    else setState("failed");
  };

  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-6 md:py-10">
        {params.get("checkout") === "cancelled" && (
          <p role="status" className="mb-6 rounded-lg border border-border bg-muted/50 p-3 text-sm">
            You left the payment page. Nothing was charged, and your folder is still saved on this device.
          </p>
        )}

        <div className="md:hidden mb-5">
          <Heading />
        </div>

        <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-8 md:gap-12 items-start">
          <div className="md:sticky md:top-24 max-w-[340px] md:max-w-none mx-auto w-full">
            <PageOne folder={folder} check={check} updatedAt={updatedAt} />
            <p className="text-xs text-muted-foreground mt-3 text-center">Page 1, with your answers.</p>
          </div>

          <div>
            <div className="hidden md:block">
              <Heading />
            </div>

            <div className="md:mt-6 space-y-3">
              <Button variant="cta" size="lg" className="w-full h-14 text-base md:text-lg" onClick={checkout} disabled={!checkoutEnabled || state === "opening"}>
                <Lock className="mr-2 h-4 w-4" />
                {state === "opening" ? "Opening secure payment…" : CHECKOUT_LABEL}
              </Button>
              {state === "failed" && (
                <p role="alert" className="text-sm text-destructive">
                  The payment page did not open. Check your connection and try again.
                </p>
              )}
              <p className="flex items-center gap-2 text-sm text-foreground">
                <ShieldCheck className="h-4 w-4 text-primary" />
                {GUARANTEE}
              </p>
              {checkoutEnabled ? (
                <p className="text-xs text-muted-foreground">
                  Payment by Stripe. The PDF is made on this device after payment; your answers are never sent to us.
                </p>
              ) : (
                <p role="note" className="text-xs text-muted-foreground">
                  Payment is not open yet. Your folder stays saved on this device until it is.
                </p>
              )}
            </div>

            <h2 className="mt-10 mb-3 font-semibold text-foreground">Also in your folder</h2>
            <ul className="grid grid-cols-3 sm:grid-cols-5 gap-3" aria-label="Pages 2 to 6, blurred until you download">
              {SECTION_TITLES.slice(1).map((title, i) => (
                <li key={title} className="text-center">
                  <div className="relative overflow-hidden rounded-[3px] bg-white shadow ring-1 ring-black/5" style={{ aspectRatio: "900 / 1273" }}>
                    <img
                      src={MOCKUP_PAGES[i + 1]}
                      alt=""
                      width={900}
                      height={1273}
                      loading="lazy"
                      className="h-full w-full scale-110 blur-[3px] select-none"
                      draggable={false}
                    />
                    <span
                      aria-hidden
                      className="absolute inset-0 flex items-center justify-center text-[10px] sm:text-xs font-bold tracking-[0.3em] text-[#a8201a]/70 -rotate-[35deg] select-none"
                    >
                      PREVIEW
                    </span>
                  </div>
                  <span className="mt-1.5 block text-xs text-muted-foreground">
                    {i + 2}. {title}
                  </span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground mt-3">Pages 2–6 are shown blurred, with example data. Yours hold your own answers.</p>

            <Link to={FOLDER_PATH} className="inline-block mt-8 text-sm underline underline-offset-2 text-muted-foreground">
              Back to edit your folder
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
