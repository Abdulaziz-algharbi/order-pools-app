import { useState } from "react";
import { PageHeader } from "@/components/layout/PageHeader";
import { Button } from "@/components/ui/Button";
import { PlusIcon } from "@/components/ui/icons";
import { AddSupplierDialog } from "@/pages/admin/suppliers/AddSupplierDialog";
import { RemovalRequestsSection } from "@/pages/admin/suppliers/RemovalRequestsSection";
import { SupplierRequestsSection } from "@/pages/admin/suppliers/SupplierRequestsSection";
import { SuppliersSection } from "@/pages/admin/suppliers/SuppliersSection";

export function AdminSuppliersPage() {
  const [adding, setAdding] = useState(false);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Suppliers"
        description="Manage supplier accounts on the platform."
        action={
          <Button onClick={() => setAdding(true)}>
            <PlusIcon className="h-4 w-4" /> Add supplier
          </Button>
        }
      />

      <SupplierRequestsSection />
      <RemovalRequestsSection />
      <SuppliersSection />

      {adding && <AddSupplierDialog onClose={() => setAdding(false)} />}
    </div>
  );
}
