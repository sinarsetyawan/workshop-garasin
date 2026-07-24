import fs from 'node:fs';
import path from 'node:path';
import { cache } from 'react';
import matter from 'gray-matter';
import { remark } from 'remark';
import remarkGfm from 'remark-gfm';
import remarkHtml from 'remark-html';

/**
 * Pembaca artikel blog berbasis file Markdown di `content/blog/*.md`.
 *
 * Semua fungsi di sini hanya jalan di server (memakai `node:fs`) dan dipanggil
 * saat build, sehingga artikel dirender jadi HTML statis — tidak ada biaya
 * parsing markdown di browser pengunjung.
 *
 * Menambah artikel = menambah satu file .md. Tidak perlu menyentuh kode.
 */

const BLOG_DIR = path.join(process.cwd(), 'content', 'blog');

export type PostMeta = {
  slug: string;
  judul: string;
  deskripsi: string;
  /** ISO date, mis. '2026-07-24' */
  tanggal: string;
  /** Tanggal revisi terakhir; jatuh kembali ke `tanggal` bila tidak diisi. */
  diperbarui: string;
  penulis: string;
  tags: string[];
  menitBaca: number;
};

export type Post = PostMeta & { html: string };

/** Rata-rata orang Indonesia membaca ±200 kata per menit. */
function hitungMenitBaca(markdown: string): number {
  const kata = markdown.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(kata / 200));
}

function bacaFile(slug: string) {
  const file = path.join(BLOG_DIR, `${slug}.md`);
  if (!fs.existsSync(file)) return null;

  const { data, content } = matter(fs.readFileSync(file, 'utf8'));
  const tanggal = String(data.tanggal ?? data.date ?? '');

  const meta: PostMeta = {
    slug,
    judul: String(data.judul ?? data.title ?? slug),
    deskripsi: String(data.deskripsi ?? data.description ?? ''),
    tanggal,
    diperbarui: String(data.diperbarui ?? data.updated ?? tanggal),
    penulis: String(data.penulis ?? data.author ?? 'Tim Garasin'),
    tags: Array.isArray(data.tags) ? data.tags.map(String) : [],
    menitBaca: hitungMenitBaca(content),
  };

  return { meta, content };
}

export const getPostSlugs = cache((): string[] => {
  if (!fs.existsSync(BLOG_DIR)) return [];
  return fs
    .readdirSync(BLOG_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((f) => f.replace(/\.md$/, ''));
});

/** Semua artikel, terbaru di atas. Hanya metadata — isi tidak ikut diparse. */
export const getAllPosts = cache((): PostMeta[] =>
  getPostSlugs()
    .map((slug) => bacaFile(slug)?.meta)
    .filter((m): m is PostMeta => Boolean(m))
    .sort((a, b) => b.tanggal.localeCompare(a.tanggal)),
);

/** Satu artikel lengkap dengan isinya yang sudah jadi HTML. */
export async function getPostBySlug(slug: string): Promise<Post | null> {
  const hasil = bacaFile(slug);
  if (!hasil) return null;

  const html = String(
    await remark().use(remarkGfm).use(remarkHtml, { sanitize: false }).process(hasil.content),
  );

  return { ...hasil.meta, html };
}

/** Artikel lain untuk bagian "Baca juga" di akhir tulisan. */
export function getRelatedPosts(slug: string, jumlah = 2): PostMeta[] {
  return getAllPosts()
    .filter((p) => p.slug !== slug)
    .slice(0, jumlah);
}

/** '2026-07-24' → '24 Juli 2026' */
export function formatTanggal(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
}
