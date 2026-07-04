import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from '@/contexts/AuthContext';
import { SuperAdminProvider } from '@/contexts/SuperAdminContext';
import { AppToaster } from '@/components/Toast';
import SessionProvider from '@/components/SessionProvider';
import AuthGate from '@/components/AuthGate';

export const metadata: Metadata = {
  title: "GARASIN - Garasi Indonesia",
  description: "GARASIN - Sistem manajemen bengkel",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="antialiased">
        <SessionProvider>
          <AuthProvider>
            <SuperAdminProvider>
              {children}
              {/* Gate verifikasi email global — memblokir semua route bila email belum terverifikasi. */}
              <AuthGate />
            </SuperAdminProvider>
          </AuthProvider>
        </SessionProvider>
        <AppToaster />
      </body>
    </html>
  );
}
