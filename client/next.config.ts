import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Static export so one single Node/Express server serves Next.js UI + /api/* + /ws
  output: 'export',
  images: {
    unoptimized: true,
  },
  trailingSlash: false,
};

export default nextConfig;
