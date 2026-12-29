import { useState } from "react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { Modal } from "@/components/ui/Modal";
import { render, screen } from "../../render";

function Page({ onDelete }: { onDelete?: () => void }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [gone, setGone] = useState(false);
  return (
    <main tabIndex={-1}>
      {!gone && <button onClick={() => setOpen(true)}>Delete…</button>}
      {/* A new onClose on every render, as the pages pass it. */}
      <Modal open={open} onClose={() => setOpen(false)} title="Delete it?" description="For good.">
        <input aria-label="Name" value={name} onChange={(e) => setName(e.target.value)} />
        <button
          onClick={() => {
            onDelete?.();
            setGone(true);
            setOpen(false);
          }}
        >
          Yes
        </button>
      </Modal>
    </main>
  );
}

const opener = () => screen.getByRole("button", { name: "Delete…" });

it("takes the focus, keeps it while typing, and gives it back on Escape", async () => {
  const { container } = render(<Page />);
  await userEvent.click(opener());

  const dialog = screen.getByRole("dialog", { name: "Delete it?" });
  expect(dialog).toHaveFocus();
  expect(dialog).toHaveAccessibleDescription("For good.");
  // The page behind can't be reached by Tab, click or screen reader.
  expect(container).toHaveAttribute("inert");

  await userEvent.type(screen.getByLabelText("Name"), "Rice");
  expect(screen.getByLabelText("Name")).toHaveFocus();
  expect(screen.getByLabelText("Name")).toHaveValue("Rice");

  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(container).not.toHaveAttribute("inert");
  expect(opener()).toHaveFocus();
});

it("puts the focus on the page when the button that opened it is gone", async () => {
  const onDelete = vi.fn();
  render(<Page onDelete={onDelete} />);
  await userEvent.click(opener());
  await userEvent.click(screen.getByRole("button", { name: "Yes" }));

  expect(onDelete).toHaveBeenCalled();
  expect(screen.getByRole("main")).toHaveFocus();
});
