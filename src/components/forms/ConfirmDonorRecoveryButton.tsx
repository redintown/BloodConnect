
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { confirmDonorRecoveryAction } from "@/app/(requester)/actions";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

export function ConfirmDonorRecoveryButton({ matchId }: { matchId: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function confirm() {
    if (loading) return;
    setLoading(true);
    setError(null);
    const result = await confirmDonorRecoveryAction(matchId);
    setLoading(false);
    if ("error" in result) {
      setError(result.error);
      return;
    }
    setOpen(false);
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <p>Check with the donor or hospital before ending this match.</p>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        Confirm donor will not donate
      </Button>
      <ConfirmDialog
        open={open}
        onClose={() => { if (!loading) setOpen(false); }}
        onConfirm={() => void confirm()}
        title="Has the donor or hospital confirmed?"
        description="Continue only after confirming that the donor has not donated and will not donate for this request. This ends the current match."
        confirmLabel="End this match"
        cancelLabel="Keep coordinating"
        tone="destructive"
        loading={loading}
      />
      {error && <Alert variant="danger">{error}</Alert>}
    </div>
  );
}
