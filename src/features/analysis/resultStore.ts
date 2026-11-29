import { useSyncExternalStore } from 'react';
import type { AnalysisReport } from '@/color-engine/pipeline';

/** Último resultado (apenas números, sem a foto). Mantido em memória. */
let current: AnalysisReport | null = null;
const listeners = new Set<() => void>();

export const resultStore = {
  get: () => current,
  set(r: AnalysisReport | null) {
    current = r;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};

export const useLastResult = () => useSyncExternalStore(resultStore.subscribe, resultStore.get, resultStore.get);
