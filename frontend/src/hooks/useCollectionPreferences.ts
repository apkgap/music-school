"use client";

import { useCallback, useEffect, useState } from "react";
import type { GridColumnCount, ViewMode } from "@/components/CollectionToolbar";

interface CollectionPreferences {
  viewMode: ViewMode;
  gridColumns: GridColumnCount;
  pageSize: number;
}

const VALID_PAGE_SIZES = new Set([6, 12, 24]);

export function useCollectionPreferences(
  storageKey: string,
  defaults: CollectionPreferences
) {
  const [viewMode, setViewModeState] = useState<ViewMode>(defaults.viewMode);
  const [gridColumns, setGridColumnsState] = useState<GridColumnCount>(
    defaults.gridColumns
  );
  const [pageSize, setPageSizeState] = useState<number>(defaults.pageSize);

  const fullKey = `music-school:collection-prefs:${storageKey}`;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(fullKey);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<CollectionPreferences>;
      if (parsed.viewMode === "grid" || parsed.viewMode === "list") {
        setViewModeState(parsed.viewMode);
      }
      if (
        parsed.gridColumns === 2 ||
        parsed.gridColumns === 3 ||
        parsed.gridColumns === 4
      ) {
        setGridColumnsState(parsed.gridColumns);
      }
      if (
        typeof parsed.pageSize === "number" &&
        VALID_PAGE_SIZES.has(parsed.pageSize)
      ) {
        setPageSizeState(parsed.pageSize);
      }
    } catch {
      // Ignore malformed localStorage entries
    }
  }, [fullKey]);

  const persist = useCallback(
    (next: CollectionPreferences) => {
      try {
        window.localStorage.setItem(fullKey, JSON.stringify(next));
      } catch {
        // Ignore storage quota / private mode errors
      }
    },
    [fullKey]
  );

  const setViewMode = useCallback(
    (nextMode: ViewMode) => {
      setViewModeState(nextMode);
      persist({ viewMode: nextMode, gridColumns, pageSize });
    },
    [gridColumns, pageSize, persist]
  );

  const setGridColumns = useCallback(
    (nextCols: GridColumnCount) => {
      setGridColumnsState(nextCols);
      persist({ viewMode, gridColumns: nextCols, pageSize });
    },
    [viewMode, pageSize, persist]
  );

  const setPageSize = useCallback(
    (nextSize: number) => {
      setPageSizeState(nextSize);
      persist({ viewMode, gridColumns, pageSize: nextSize });
    },
    [viewMode, gridColumns, persist]
  );

  return {
    viewMode,
    gridColumns,
    pageSize,
    setViewMode,
    setGridColumns,
    setPageSize,
  };
}
