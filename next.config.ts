import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  reactStrictMode: false, // Nonaktifkan StrictMode agar useEffect tidak dipanggil 2x di dev
  productionBrowserSourceMaps: true,
  // Aktifkan source maps untuk development
  webpack: (config, { dev }) => {
    if (dev) {
      config.devtool = 'eval-source-map';
    }
    return config;
  },
};

export default nextConfig;
