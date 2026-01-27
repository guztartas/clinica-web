import type { Metadata } from 'next';
import { Space_Grotesk, IBM_Plex_Sans } from 'next/font/google';
import { Providers } from './providers';
import { ThemeScript } from '@/components/theme-script';
import { brand } from '@/config/brand';
import './globals.css';

const displayFont = Space_Grotesk({
  subsets: ['latin'],
  variable: '--font-display',
});

const bodyFont = IBM_Plex_Sans({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-body',
});

export const metadata: Metadata = {
  title: 'Quick Schedule',
  description: 'Multi-tenant appointment scheduling platform',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const brandStyles: React.CSSProperties = {
    '--background-light': brand.colors.light.background,
    '--foreground-light': brand.colors.light.foreground,
    '--card-light': brand.colors.light.card,
    '--card-foreground-light': brand.colors.light.cardForeground,
    '--popover-light': brand.colors.light.popover,
    '--popover-foreground-light': brand.colors.light.popoverForeground,
    '--primary-light': brand.colors.light.primary,
    '--primary-foreground-light': brand.colors.light.primaryForeground,
    '--secondary-light': brand.colors.light.secondary,
    '--secondary-foreground-light': brand.colors.light.secondaryForeground,
    '--muted-light': brand.colors.light.muted,
    '--muted-foreground-light': brand.colors.light.mutedForeground,
    '--accent-light': brand.colors.light.accent,
    '--accent-foreground-light': brand.colors.light.accentForeground,
    '--destructive-light': brand.colors.light.destructive,
    '--destructive-foreground-light': brand.colors.light.destructiveForeground,
    '--border-light': brand.colors.light.border,
    '--input-light': brand.colors.light.input,
    '--ring-light': brand.colors.light.ring,
    '--background-dark': brand.colors.dark.background,
    '--foreground-dark': brand.colors.dark.foreground,
    '--card-dark': brand.colors.dark.card,
    '--card-foreground-dark': brand.colors.dark.cardForeground,
    '--popover-dark': brand.colors.dark.popover,
    '--popover-foreground-dark': brand.colors.dark.popoverForeground,
    '--primary-dark': brand.colors.dark.primary,
    '--primary-foreground-dark': brand.colors.dark.primaryForeground,
    '--secondary-dark': brand.colors.dark.secondary,
    '--secondary-foreground-dark': brand.colors.dark.secondaryForeground,
    '--muted-dark': brand.colors.dark.muted,
    '--muted-foreground-dark': brand.colors.dark.mutedForeground,
    '--accent-dark': brand.colors.dark.accent,
    '--accent-foreground-dark': brand.colors.dark.accentForeground,
    '--destructive-dark': brand.colors.dark.destructive,
    '--destructive-foreground-dark': brand.colors.dark.destructiveForeground,
    '--border-dark': brand.colors.dark.border,
    '--input-dark': brand.colors.dark.input,
    '--ring-dark': brand.colors.dark.ring,
  } as React.CSSProperties;

  return (
    <html lang="pt-BR" className={`${displayFont.variable} ${bodyFont.variable}`} suppressHydrationWarning>
      <body style={brandStyles}>
        <ThemeScript />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
