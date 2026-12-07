"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ModalProps {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  maxWidthClass?: string;
}

export default function Modal({
  open,
  title,
  onClose,
  children,
  maxWidthClass = "max-w-lg",
}: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent
        id="music-school-modal-dialog"
        className={`music-school-modal__dialog max-h-[90vh] overflow-y-auto border-[#26272f] bg-[#111217] p-6 ${maxWidthClass}`}
      >
        <DialogHeader
          id="music-school-modal-header"
          className="music-school-modal__header flex flex-row items-center justify-between space-y-0 border-b border-[#26272f] pb-3.5"
        >
          <DialogTitle
            id="music-school-modal-title"
            className="music-school-modal__title text-base font-normal text-[#f5f5f5]"
          >
            {title}
          </DialogTitle>
          <Button
            id="music-school-modal-close-btn"
            type="button"
            variant="ghost"
            size="icon"
            onClick={onClose}
            className="music-school-modal__close-btn h-8 w-8 border border-transparent text-[#9a9cae] hover:border-[#ffffff] hover:bg-[#1b1c22] hover:text-[#f5f5f5]"
            aria-label="ปิดหน้าต่าง"
          >
            <i
              id="music-school-modal-close-icon"
              className="music-school-modal__close-icon ri-close-line text-lg"
            />
          </Button>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
