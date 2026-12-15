"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { Moon, Sun, X } from "lucide-react";
import {
  useEffect,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
const button = cva("btn", {
  variants: {
    variant: { default: "primary", outline: "outlineBtn", ghost: "ghost" },
  },
});
export function Button({
  asChild,
  variant = "default",
  ...props
}: ComponentProps<"button"> & {
  asChild?: boolean;
  variant?: "default" | "outline" | "ghost";
}) {
  const Comp = asChild ? Slot : "button";
  return <Comp className={button({ variant })} {...props} />;
}
export function Brand() {
  return (
    <a className="brand" href="/dashboard" title="Dashboard">
      <svg width="30" height="30" viewBox="0 0 32 32" fill="#7043ee">
        <path d="M3 9 16 2l13 7-13 7zM3 16l4-2.2 9 4.9 9-4.9 4 2.2-13 7zM3 23l4-2.2 9 4.9 9-4.9 4 2.2-13 7z" />
      </svg>
      <span>BuildFlow</span>
    </a>
  );
}
export function Icon({
  label,
  children,
  ...p
}: ComponentProps<"button"> & { label: string }) {
  return (
    <button type="button" title={label} aria-label={label} {...p}>
      {children}
    </button>
  );
}
export function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={(v) => !v && close()}>
      <Dialog.Portal>
        <Dialog.Overlay className="shade" />
        <Dialog.Content
          className="modal card stack"
          aria-describedby={undefined}
        >
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Close className="close" aria-label="Close">
            <X />
          </Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function Theme() {
  const [dark, set] = useState(false);
  useEffect(() => {
    set(localStorage.theme === "dark");
    document.body.classList.toggle("dark", localStorage.theme === "dark");
    return () => document.body.classList.remove("dark");
  }, []);
  return (
    <Icon
      label="Toggle theme"
      onClick={() => {
        localStorage.theme = dark ? "light" : "dark";
        set(!dark);
        document.body.classList.toggle("dark", !dark);
      }}
    >
      {dark ? <Sun /> : <Moon />}
    </Icon>
  );
}
