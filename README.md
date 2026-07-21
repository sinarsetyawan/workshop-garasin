This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Environment Variables

Disimpan di `.env.local` (tidak di-commit).

| Variabel | Default | Keterangan |
|---|---|---|
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | — | Kredensial Google OAuth (NextAuth). |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL` | — | `NEXTAUTH_URL` harus sama persis dengan host yang dibuka di browser. |
| `NEXT_PUBLIC_API_BASE_URL` | `/api` | Base path API (relatif, di-rewrite ke backend via `next.config.ts`). |
| `BACKEND_URL` | `http://localhost:8082` | Target rewrite ke Spring Boot. Server-side only. |
| `NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES` | `60` | Menit tanpa aktivitas sebelum popup peringatan muncul. |
| `NEXT_PUBLIC_IDLE_WARNING_SECONDS` | `60` | Detik toleransi pada popup sebelum logout otomatis. |

### Idle auto-logout

Setelah `NEXT_PUBLIC_IDLE_TIMEOUT_MINUTES` menit tanpa aktivitas, muncul popup dengan hitung mundur
`NEXT_PUBLIC_IDLE_WARNING_SECONDS` detik dan dua pilihan: **Tetap di halaman ini** atau **Logout**.
Bila tidak diklik, user logout otomatis.

- Implementasi: [`src/hooks/useIdleTimeout.ts`](src/hooks/useIdleTimeout.ts) +
  [`src/components/IdleWarningModal.tsx`](src/components/IdleWarningModal.tsx),
  konfigurasi di [`src/lib/idleConfig.ts`](src/lib/idleConfig.ts).
- Aktif di halaman yang memakai komponen `Layout`, dan hanya saat user sudah login.
- Sinkron antar-tab: klik "Tetap di halaman ini" di satu tab menutup popup di tab lain.
- Saat popup tampil, menggerakkan mouse **tidak** mereset timer — user harus klik tombol secara eksplisit.
- Nilai env yang tidak valid (kosong, `0`, bukan angka) otomatis jatuh ke default.

> ⚠️ `NEXT_PUBLIC_*` di-inline saat **build**, bukan dibaca saat runtime. Setelah mengubah nilainya,
> restart `npm run dev`; di production perlu **rebuild**, bukan sekadar restart server.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.
