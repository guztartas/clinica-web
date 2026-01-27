import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@quick-schedule/db', '@quick-schedule/shared'],
};

export default nextConfig;
