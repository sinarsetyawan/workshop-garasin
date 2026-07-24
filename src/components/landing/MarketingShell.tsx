import LandingNav from '@/components/landing/LandingNav';
import LandingFooter from '@/components/landing/LandingFooter';
import CtaPenutup from '@/components/landing/CtaPenutup';

type Props = {
  children: React.ReactNode;
  /** Judul & ajakan pada pita CTA penutup — beda-beda tiap halaman. */
  ctaJudul?: string;
  ctaDeskripsi?: string;
  ctaTombol?: string;
  /** Setel true bila halaman TIDAK diawali hero gelap (mis. artikel blog),
   *  supaya tulisan nav tidak jadi putih di atas latar putih. */
  navSolid?: boolean;
};

/**
 * Kerangka halaman marketing (selain landing '/'): nav, isi, CTA penutup, footer.
 *
 * Catatan penting: halaman yang memakai shell ini TIDAK boleh memasang
 * <AuthedRedirect /> — pengunjung yang kebetulan sedang login harus tetap bisa
 * membaca halaman ini, bukan dilempar ke dashboard.
 */
export default function MarketingShell({
  children,
  ctaJudul,
  ctaDeskripsi,
  ctaTombol,
  navSolid = false,
}: Props) {
  return (
    <main className="min-h-screen overflow-x-hidden bg-white text-gray-900">
      <LandingNav solid={navSolid} />
      {children}
      <CtaPenutup judul={ctaJudul} deskripsi={ctaDeskripsi} tombolUtama={ctaTombol} />
      <LandingFooter />
    </main>
  );
}
