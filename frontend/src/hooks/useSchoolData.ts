"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchBootstrapData, type BootstrapPayload } from "@/lib/api";

const EMPTY_DATA: BootstrapPayload = {
  users: [],
  courses: [],
  rooms: [],
  branches: [],
  specialties: [],
  packages: [],
  schedules: [],
  enrollments: [],
  attendance: [],
  lesson_logs: [],
};

type StoreState = {
  data: BootstrapPayload;
  loading: boolean;
  error: string | null;
  loaded: boolean;
};

let storeState: StoreState = {
  data: EMPTY_DATA,
  loading: true,
  error: null,
  loaded: false,
};

const INITIAL_SSR_STATE: StoreState = {
  data: EMPTY_DATA,
  loading: true,
  error: null,
  loaded: false,
};

let inflightFetch: Promise<void> | null = null;
let bootstrapRequestID = 0;
const listeners = new Set<(next: StoreState) => void>();

function notifyListeners() {
  for (const listener of listeners) {
    listener(storeState);
  }
}

async function runBootstrapFetch(force = false): Promise<void> {
  if (inflightFetch && !force) {
    return inflightFetch;
  }

  if (!storeState.loaded) {
    storeState = { ...storeState, loading: true };
    notifyListeners();
  }

  const requestID = ++bootstrapRequestID;
  inflightFetch = fetchBootstrapData()
    .then((res) => {
      if (requestID !== bootstrapRequestID) return;
      storeState = {
        data: res,
        loading: false,
        error: null,
        loaded: true,
      };
    })
    .catch((err) => {
      if (requestID !== bootstrapRequestID) return;
      storeState = {
        ...storeState,
        loading: false,
        error:
          err instanceof Error
            ? err.message
            : "ไม่สามารถโหลดข้อมูลจาก Backend ได้",
      };
    })
    .finally(() => {
      if (requestID !== bootstrapRequestID) return;
      inflightFetch = null;
      notifyListeners();
    });

  return inflightFetch;
}

export function useSchoolData() {
  const [state, setState] = useState<StoreState>(INITIAL_SSR_STATE);

  useEffect(() => {
    listeners.add(setState);
    setState(storeState);
    if (!storeState.loaded && !inflightFetch) {
      void runBootstrapFetch(false);
    }
    return () => {
      listeners.delete(setState);
    };
  }, []);

  const setData = useCallback(
    (updater: (prev: BootstrapPayload) => BootstrapPayload) => {
      storeState = {
        ...storeState,
        data: updater(storeState.data),
      };
      notifyListeners();
    },
    []
  );

  const reload = useCallback(async () => {
    await runBootstrapFetch(true);
  }, []);

  return {
    data: state.data,
    loading: state.loading,
    error: state.error,
    setData,
    reload,
  };
}
