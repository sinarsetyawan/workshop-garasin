import type { NextConfig } from "next";

const BACKEND_URL = process.env.BACKEND_URL || "http://localhost:8082";

const nextConfig: NextConfig = {
  reactStrictMode: false, // Nonaktifkan StrictMode agar useEffect tidak dipanggil 2x di dev
  productionBrowserSourceMaps: true,
  webpack: (config, { dev }) => {
    if (dev) {
      config.devtool = 'eval-source-map';
    }
    return config;
  },
  async rewrites() {
    // Proxy /api/* ke backend Spring agar browser dan backend same-origin
    // (cookie HttpOnly + SameSite=Lax bisa terkirim tanpa CORS gymnastics).
    //
    // ⚠️ Path collision: NextAuth juga pakai prefix /api/auth/* (session, csrf,
    // providers, callback, signin, signout, _log). Kita harus pisah:
    //   - beforeFiles: forward path Spring auth SPESIFIK ke backend
    //   - filesystem (App Router /api/auth/[...nextauth]) handle path NextAuth
    //   - afterFiles: forward sisa /api/* (non-auth) ke backend
    const springAuthPaths = [
      '/api/auth/login',
      '/api/auth/register',
      '/api/auth/refresh',
      '/api/auth/logout',
      '/api/auth/me',
      '/api/auth/google-auth',
      '/api/auth/forgot-password',
      '/api/auth/reset-password',
      '/api/auth/verify-email',
      '/api/auth/my-perusahaan',
      '/api/auth/select-tenant',
      // 2FA Google Authenticator (TOTP) — endpoint Spring, bukan NextAuth.
      '/api/auth/totp/setup',
      '/api/auth/totp/activate',
      '/api/auth/totp/disable',
      '/api/auth/totp/verify',
      '/api/auth/totp/reset/request',
      '/api/auth/totp/reset/confirm',
      // Verifikasi email via OTP — endpoint Spring, bukan NextAuth.
      '/api/auth/email-otp/send',
      '/api/auth/email-otp/verify',
    ];

    return {
      // beforeFiles: forward path Spring auth eksplisit ke backend
      // (sebelum apapun, jadi tidak ketabrak NextAuth catch-all).
      beforeFiles: springAuthPaths.map((p) => ({
        source: p,
        destination: `${BACKEND_URL}${p}`,
      })),
      afterFiles: [],
      // fallback: setelah dynamic routes (termasuk [...nextauth]) di-check.
      // NextAuth akan handle /api/auth/session, /api/auth/csrf, dll dulu;
      // sisa /api/* (mis. /api/users, /api/perusahaan) jatuh ke backend.
      fallback: [
        {
          source: '/api/:path*',
          destination: `${BACKEND_URL}/api/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
