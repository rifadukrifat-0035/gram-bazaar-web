"use client";
import { useEffect, useRef, type ReactNode } from "react";
/** Native modal supplies background inertness and keyboard containment. */
export default function AccessibleDrawer({
  label,
  onClose,
  children,
}: {
  label: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    const node = dialog.current;
    node?.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      node?.close();
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  const close = () => {
    if (closing.current) return;
    closing.current = true;
    const panel = dialog.current?.querySelector<HTMLElement>(".drawer");
    if (
      panel &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      panel.animate
    ) {
      panel
        .animate(
          [{ transform: "translateX(0)" }, { transform: "translateX(100%)" }],
          { duration: 160, easing: "ease-in", fill: "forwards" },
        )
        .finished.then(onClose, onClose);
    } else onClose();
  };
  return (
    <dialog
      ref={dialog}
      className="editorial-dialog"
      aria-label={label}
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        const controls = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            "a[href],button:not(:disabled),input:not(:disabled),select:not(:disabled),textarea:not(:disabled),[tabindex='0']",
          ),
        ).filter((node) => node.getClientRects().length > 0);
        const first = controls[0],
          last = controls.at(-1);
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last?.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first?.focus();
        }
      }}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (
          e.target === e.currentTarget ||
          (e.target as Element).closest("[data-drawer-close]")
        )
          close();
      }}
    >
      {children}
    </dialog>
  );
}
