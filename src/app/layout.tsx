import type { Metadata } from 'next';
import React from 'react';
import { AppProviders } from '@/components/AppProviders';
import './globals.css';

export const metadata: Metadata = {
  title: 'PraxisFHIR — Online-Psychotherapie (FHIR R4 & Medplum)',
  description:
    'DSGVO-konforme klinische Online-Psychotherapie-Plattform auf Basis von Next.js 16, Medplum FHIR R4, 10 Medplum Bots und GCP Cloud Run (europe-west3).',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="de">
      <body>
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
