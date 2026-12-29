import { useState } from "react";
import { AccountFields } from "@/components/domain/AccountFields";
import { AddressFields, emptyAddressFields } from "@/components/domain/AddressFields";
import { Button } from "@/components/ui/Button";
import { ErrorText } from "@/components/ui/ErrorText";
import { Modal } from "@/components/ui/Modal";
import { useAccountAddress } from "@/hooks/useAccountAddress";
import { useAction } from "@/hooks/useAction";
import { accountInput, addressInput, emptyAccountFields, type AccountFieldsValue } from "@/lib/account-forms";
import { createSupplierAccount, type CreateAddressInput } from "@/services/api";

/** Mounted while it's open, so each one starts empty. */
export function AddSupplierDialog({ onClose }: { onClose: () => void }) {
  const [account, setAccount] = useState(emptyAccountFields);
  const [address, setAddress] = useState(emptyAddressFields);
  const withAddress = useAccountAddress();
  const add = useAction(
    (input: { account: AccountFieldsValue; address: CreateAddressInput }) =>
      withAddress(input.address, (id) => createSupplierAccount({ ...input.account, addresses: [id] })),
    { failed: "Could not create supplier.", onDone: onClose },
  );

  const handleCreate = () => {
    const input = { account: accountInput(account), address: addressInput(address) };
    if (!input.account || !input.address) {
      add.refuse("All fields except street are required.");
      return;
    }
    add.run({ account: input.account, address: input.address });
  };

  return (
    <Modal
      open
      onClose={() => !add.isBusy && onClose()}
      title="Add supplier"
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={add.isBusy}>
            Cancel
          </Button>
          <Button onClick={handleCreate} isLoading={add.isBusy}>
            Create
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <AccountFields idPrefix="s" value={account} onChange={setAccount} forSomeoneElse />
        <div>
          <p className="mb-2 text-sm font-medium text-primary">
            Address<span className="text-red-500"> *</span>
          </p>
          <AddressFields value={address} onChange={setAddress} />
        </div>
        <ErrorText>{add.error}</ErrorText>
      </div>
    </Modal>
  );
}
