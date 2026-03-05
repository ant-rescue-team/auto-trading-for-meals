import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  turbopack: {
    root: __dirname, // apps/frontend가 워크스페이스 루트임을 명시
  },
};

export default nextConfig;
