import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from '@/contexts/AuthContext';
import { SuperAdminProvider } from '@/contexts/SuperAdminContext';
import { AppToaster } from '@/components/Toast';
import SessionProvider from '@/components/SessionProvider';

export const metadata: Metadata = {
  title: "Sistem Bengkel",
  description: "Sistem manajemen bengkel",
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
            </SuperAdminProvider>
          </AuthProvider>
        </SessionProvider>
        <AppToaster />
      </body>
    </html>
  );
}
