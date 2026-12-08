'use client';

import useSWR, { type KeyedMutator } from 'swr';
import type { BotMetadata } from '@bots/shared/types';
import type { ClinicalOverviewResponse } from '@/modules/fhir/types';

async function jsonFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Request failed (${response.status}) for ${url}`);
  }
  return (await response.json()) as T;
}

export interface UseClinicalOverviewResult {
  data: ClinicalOverviewResponse | undefined;
  overview: ClinicalOverviewResponse | undefined;
  error: Error | undefined;
  isLoading: boolean;
  isValidating: boolean;
  mutate: KeyedMutator<ClinicalOverviewResponse>;
  refresh: () => Promise<ClinicalOverviewResponse | undefined>;
}

export function useClinicalOverview(): UseClinicalOverviewResult {
  const swr = useSWR<ClinicalOverviewResponse, Error>(
    '/api/fhir/overview',
    jsonFetcher,
    {
      revalidateOnFocus: false,
      dedupingInterval: 2000,
    }
  );

  return {
    data: swr.data,
    overview: swr.data,
    error: swr.error,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
    refresh: () => swr.mutate(),
  };
}

export interface BotsCatalogResponse {
  bots: BotMetadata[];
}

export interface UseBotsCatalogResult {
  data: BotsCatalogResponse | undefined;
  bots: BotMetadata[];
  error: Error | undefined;
  isLoading: boolean;
  isValidating: boolean;
  mutate: KeyedMutator<BotsCatalogResponse>;
  refresh: () => Promise<BotsCatalogResponse | undefined>;
}

export function useBotsCatalog(): UseBotsCatalogResult {
  const swr = useSWR<BotsCatalogResponse, Error>('/api/bots', jsonFetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 5000,
  });

  return {
    data: swr.data,
    bots: swr.data?.bots ?? [],
    error: swr.error,
    isLoading: swr.isLoading,
    isValidating: swr.isValidating,
    mutate: swr.mutate,
    refresh: () => swr.mutate(),
  };
}
