'use client';

import React, { useState } from 'react';
import createCache from '@emotion/cache';
import { CacheProvider } from '@emotion/react';
import { CssBaseline, ThemeProvider } from '@mui/material';
import { useServerInsertedHTML } from 'next/navigation';
import { I18nextProvider } from 'react-i18next';
import { SWRConfig } from 'swr';
import i18n from '@/locales/i18n';
import { clinicalTheme } from './theme';

async function defaultJsonFetcher<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    const errorPayload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(errorPayload?.error ?? `Request failed with status ${response.status}`);
  }
  return (await response.json()) as T;
}

function EmotionCacheProvider({ children }: { children: React.ReactNode }) {
  const [{ cache, flush }] = useState(() => {
    const emotionCache = createCache({ key: 'mui' });
    emotionCache.compat = true;
    const prevInsert = emotionCache.insert;
    let inserted: string[] = [];

    emotionCache.insert = (...args) => {
      const serialized = args[1];
      if (emotionCache.inserted[serialized.name] === undefined) {
        inserted.push(serialized.name);
      }
      return prevInsert(...args);
    };

    const flushInserted = () => {
      const prevInserted = inserted;
      inserted = [];
      return prevInserted;
    };

    return { cache: emotionCache, flush: flushInserted };
  });

  useServerInsertedHTML(() => {
    const names = flush();
    if (names.length === 0) {
      return null;
    }
    let styles = '';
    for (const name of names) {
      const entry = cache.inserted[name];
      if (typeof entry === 'string') {
        styles += entry;
      }
    }
    return (
      <style
        key={cache.key}
        data-emotion={`${cache.key} ${names.join(' ')}`}
        dangerouslySetInnerHTML={{ __html: styles }}
      />
    );
  });

  return <CacheProvider value={cache}>{children}</CacheProvider>;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  return (
    <EmotionCacheProvider>
      <ThemeProvider theme={clinicalTheme}>
        <CssBaseline />
        <I18nextProvider i18n={i18n}>
          <SWRConfig
            value={{
              fetcher: defaultJsonFetcher,
              revalidateOnFocus: false,
              shouldRetryOnError: false,
            }}
          >
            {children}
          </SWRConfig>
        </I18nextProvider>
      </ThemeProvider>
    </EmotionCacheProvider>
  );
}
