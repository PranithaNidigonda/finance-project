"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { Modal } from "@/components/ui/Modal";
import ManualAccountForm from "./ManualAccountForm";

export default function AccountActions({ defaultHolder }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <Plus className="h-4 w-4" /> Add account
      </Button>
      <ButtonLink href="/accounts/link" variant="secondary">
        Try demo linking
      </ButtonLink>

      <Modal open={open} onClose={() => setOpen(false)} title="Add a bank account">
        <ManualAccountForm
          defaultHolder={defaultHolder}
          onCancel={() => setOpen(false)}
          onSaved={() => {
            setOpen(false);
            router.refresh();
          }}
        />
      </Modal>
    </>
  );
}