import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createAddress, deleteAddress, updateAddress, type CreateAddressInput } from "@/services/api";
import { loadState } from "@/hooks/loadState";
import { ErrorText } from "@/components/ui/ErrorText";
import { queries } from "@/services/queries";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { useAction } from "@/hooks/useAction";
import { PageHeader } from "@/components/layout/PageHeader";
import { Card, CardContent } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { AddressFields, emptyAddressFields, type AddressFieldsValue } from "@/components/domain/AddressFields";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Spinner";
import { MapPinIcon, PlusIcon, TrashIcon } from "@/components/ui/icons";
import { addressInput } from "@/lib/account-forms";
import type { Address } from "@/types/domain";

function toFields(a: Address): AddressFieldsValue {
  return { location: a.location, region: a.region, city: a.city, street: a.street ?? "" };
}

// Shared by both retailer and supplier panels — addresses aren't
// role-specific (see address.model.ts), and the backend already scopes
// GET/PATCH/DELETE /addresses to the caller's own.
export function AddressBookPage() {
  const addressesQuery = useQuery(queries.addresses());
  const addresses = addressesQuery.data;
  const { isLoading, error, retry } = loadState(addressesQuery);

  const [formOpen, setFormOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Address | null>(null);
  const [fields, setFields] = useState<AddressFieldsValue>(emptyAddressFields);
  const save = useAction(
    (input: CreateAddressInput) => (editTarget ? updateAddress(editTarget._id, { ...input, street: input.street ?? null }) : createAddress(input)),
    { failed: "Could not save address.", onDone: () => setFormOpen(false) },
  );
  const [deleteTarget, setDeleteTarget] = useState<Address | null>(null);
  const remove = useAction(deleteAddress, {
    // e.g. the only address, or one a joined pool delivers to.
    failed: "Could not delete address.",
    onDone: () => setDeleteTarget(null),
  });

  const openCreate = () => {
    setEditTarget(null);
    setFields(emptyAddressFields);
    save.reset();
    setFormOpen(true);
  };

  const openEdit = (a: Address) => {
    setEditTarget(a);
    setFields(toFields(a));
    save.reset();
    setFormOpen(true);
  };

  const openDelete = (a: Address) => {
    setDeleteTarget(a);
    remove.reset();
  };

  const handleSave = () => {
    const input = addressInput(fields);
    if (input) save.run(input);
    else save.refuse("Map link, region, and city are required.");
  };

  return (
    <div>
      <PageHeader
        title="Addresses"
        description="Delivery addresses saved on your account."
        action={
          <Button onClick={openCreate}>
            <PlusIcon className="h-4 w-4" /> Add address
          </Button>
        }
      />

      {error ? (
        <ErrorState error={error} onRetry={retry} />
      ) : isLoading ? (
        <div className="space-y-3">
          {Array.from({ length: 2 }).map((_, i) => (
            <Skeleton key={i} className="h-20 w-full" />
          ))}
        </div>
      ) : (addresses ?? []).length === 0 ? (
        <EmptyState
          icon={<MapPinIcon className="h-8 w-8" />}
          title="No addresses yet"
          description="Add a delivery address to use when you join a pool."
        />
      ) : (
        <div className="space-y-3">
          {addresses!.map((a) => (
            <Card key={a._id}>
              <CardContent className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0">
                  <p className="font-medium text-primary">
                    {[a.street, a.city, a.region].filter(Boolean).join(", ")}
                  </p>
                  <a
                    href={a.location}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-1 inline-block text-sm text-tertiary hover:underline"
                  >
                    View on map
                  </a>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button size="sm" variant="outline" onClick={() => openEdit(a)}>
                    Edit
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => openDelete(a)} aria-label="Delete address">
                    <TrashIcon className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => !save.isBusy && setFormOpen(false)}
        title={editTarget ? "Edit address" : "Add address"}
        footer={
          <>
            <Button variant="outline" onClick={() => setFormOpen(false)} disabled={save.isBusy}>
              Cancel
            </Button>
            <Button onClick={handleSave} isLoading={save.isBusy}>
              Save
            </Button>
          </>
        }
      >
        <AddressFields value={fields} onChange={setFields} />
        <ErrorText className="mt-2">{save.error}</ErrorText>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        title="Delete this address?"
        description="This cannot be undone."
        confirmLabel="Delete"
        danger
        action={remove}
        onConfirm={() => deleteTarget && remove.run(deleteTarget._id)}
      />
    </div>
  );
}
