import { Link } from "react-router-dom";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { FOLDER_PATH } from "../paths";

/**
 * /preview stand-in until block C9 (docs/PHASE_A_AUDIT.md section 6), which
 * renders page 1 of the PDF and the checkout. It says only what is true now.
 */
export default function PreviewPage() {
  return (
    <div className="min-h-screen bg-background">
      <Navbar />
      <main className="max-w-2xl mx-auto px-4 py-10">
        <Card className="p-6 space-y-4">
          <h1 className="text-2xl font-bold text-foreground">Your Red Folder is saved on this device</h1>
          <p className="text-muted-foreground">
            The preview and the PDF download are not ready yet. Your answers stay on this device until they are.
          </p>
          <Link to={FOLDER_PATH}>
            <Button variant="outline">Back to your folder</Button>
          </Link>
        </Card>
      </main>
    </div>
  );
}
