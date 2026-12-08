"use client";

import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  tone?: "primary" | "danger";
}

export interface NotifyOptions {
  title: string;
  description?: string;
  okText?: string;
  tone?: "info" | "success" | "danger";
}

interface ConfirmContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
  notify: (options: NotifyOptions) => Promise<void>;
}

type DialogState =
  | { kind: "closed" }
  | { kind: "confirm"; options: ConfirmOptions; resolve: (ok: boolean) => void }
  | { kind: "notify"; options: NotifyOptions; resolve: () => void };

const TONE_ICON: Record<string, { icon: string; className: string }> = {
  primary: { icon: "ri-question-line", className: "bg-[#1b84ff]/15 text-[#1b84ff]" },
  danger: { icon: "ri-error-warning-line", className: "bg-[#f8285a]/15 text-[#f8285a]" },
  info: { icon: "ri-information-line", className: "bg-[#1b84ff]/15 text-[#1b84ff]" },
  success: { icon: "ri-check-line", className: "bg-[#17c653]/15 text-[#17c653]" },
};

const ConfirmContext = createContext<ConfirmContextValue | null>(null);

export function useConfirm(): ConfirmContextValue {
  const ctx = useContext(ConfirmContext);
  if (!ctx) {
    throw new Error("useConfirm must be used within ConfirmProvider");
  }
  return ctx;
}

export default function ConfirmProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<DialogState>({ kind: "closed" });
  const resolveRef = useRef<((value: boolean) => void) | null>(null);

  const settle = useCallback((value: boolean) => {
    const resolve = resolveRef.current;
    resolveRef.current = null;
    setState({ kind: "closed" });
    resolve?.(value);
  }, []);

  const confirm = useCallback(
    (options: ConfirmOptions) =>
      new Promise<boolean>((resolve) => {
        resolveRef.current?.(false);
        resolveRef.current = resolve;
        setState({ kind: "confirm", options, resolve });
      }),
    []
  );

  const notify = useCallback(
    (options: NotifyOptions) =>
      new Promise<void>((resolve) => {
        resolveRef.current?.(false);
        resolveRef.current = () => resolve();
        setState({ kind: "notify", options, resolve });
      }),
    []
  );

  const isOpen = state.kind !== "closed";
  const options =
    state.kind === "confirm" || state.kind === "notify" ? state.options : null;
  const tone =
    state.kind === "confirm"
      ? state.options.tone ?? "primary"
      : state.kind === "notify"
        ? state.options.tone ?? "info"
        : "info";
  const toneMeta = TONE_ICON[tone] ?? TONE_ICON.info;
  const isDanger = state.kind === "confirm" && state.options.tone === "danger";
  const okLabel =
    state.kind === "confirm"
      ? state.options.confirmText ?? "ยืนยัน"
      : state.kind === "notify"
        ? state.options.okText ?? "ตกลง"
        : "";

  return (
    <ConfirmContext.Provider value={{ confirm, notify }}>
      {children}
      <Dialog
        open={isOpen}
        onOpenChange={(next) => {
          if (!next) settle(false);
        }}
      >
        <DialogContent
          id="music-school-confirm-dialog"
          className="music-school-confirm__dialog max-w-md border-[#26272f] bg-[#111217] p-0"
        >
          <div
            id="music-school-confirm-body"
            className="music-school-confirm__body p-6"
          >
            <div
              id="music-school-confirm-top"
              className="music-school-confirm__top flex items-start gap-3.5"
            >
              <span
                id="music-school-confirm-icon"
                className={`music-school-confirm__icon inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${toneMeta.className}`}
                aria-hidden="true"
              >
                <i
                  id="music-school-confirm-icon-inner"
                  className={`music-school-confirm__icon-inner ${toneMeta.icon} text-lg`}
                />
              </span>
              <div
                id="music-school-confirm-text"
                className="music-school-confirm__text min-w-0 flex-1"
              >
                <DialogTitle
                  id="music-school-confirm-title"
                  className="music-school-confirm__title text-base font-normal text-[#f5f5f5]"
                >
                  {options?.title ?? ""}
                </DialogTitle>
                {options?.description ? (
                  <DialogDescription
                    id="music-school-confirm-desc"
                    className="music-school-confirm__desc mt-1.5 text-xs lg:text-sm text-[#9a9cae]"
                  >
                    {options.description}
                  </DialogDescription>
                ) : null}
              </div>
            </div>

            <div
              id="music-school-confirm-actions"
              className="music-school-confirm__actions mt-6 flex justify-end gap-2"
            >
              {state.kind === "confirm" ? (
                <Button
                  id="music-school-confirm-cancel-btn"
                  type="button"
                  variant="outline"
                  onClick={() => settle(false)}
                  className="music-school-confirm__cancel-btn h-9 border-[#1e2028] bg-[#16181f] px-4 text-xs lg:text-sm text-[#9a9cae] hover:text-[#f5f5f5]"
                >
                  {state.options.cancelText ?? "ยกเลิก"}
                </Button>
              ) : null}
              <Button
                id="music-school-confirm-ok-btn"
                type="button"
                onClick={() => settle(true)}
                className={`music-school-confirm__ok-btn h-9 px-4 text-xs lg:text-sm ${
                  isDanger
                    ? "music-school-confirm__ok-btn-2 bg-[#f8285a] text-white hover:bg-[#f8285a]/90"
                    : ""
                }`}
              >
                {okLabel}
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </ConfirmContext.Provider>
  );
}
