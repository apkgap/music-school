"use client";

import { useCallback, useMemo, useState } from "react";
import { useConfirm } from "@/components/ui/ConfirmDialog";

export function useBulkSelection(visibleIds: string[]) {
  const { confirm } = useConfirm();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleting, setBulkDeleting] = useState(false);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);

  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selectedSet.has(id));

  const toggleOne = useCallback((id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const toggleAllVisible = useCallback(() => {
    setSelectedIds((prev) => {
      if (visibleIds.length === 0) return prev;
      const set = new Set(prev);
      const allSelected = visibleIds.every((id) => set.has(id));
      if (allSelected) {
        return prev.filter((id) => !visibleIds.includes(id));
      }
      const next = new Set(prev);
      for (const id of visibleIds) next.add(id);
      return Array.from(next);
    });
  }, [visibleIds]);

  const clearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const runBulkDelete = useCallback(
    async (
      deleteOne: (id: string) => Promise<void>,
      onAfterDelete: () => Promise<void>
    ) => {
      if (selectedIds.length === 0 || bulkDeleting) return;
      const ok = await confirm({
        tone: "danger",
        title: "ลบรายการที่เลือก",
        description: `ต้องการลบรายการที่เลือกทั้งหมด ${selectedIds.length} รายการใช่หรือไม่?`,
        confirmText: "ลบ",
      });
      if (!ok) return;

      setBulkDeleting(true);
      try {
        await Promise.all(selectedIds.map((id) => deleteOne(id)));
        setSelectedIds([]);
        await onAfterDelete();
      } finally {
        setBulkDeleting(false);
      }
    },
    [selectedIds, bulkDeleting, confirm]
  );

  return {
    selectedIds,
    selectedSet,
    selectedCount: selectedIds.length,
    allVisibleSelected,
    bulkDeleting,
    toggleOne,
    toggleAllVisible,
    clearSelection,
    runBulkDelete,
  };
}
