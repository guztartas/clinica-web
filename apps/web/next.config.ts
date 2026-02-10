import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@quick-schedule/db', '@quick-schedule/shared'],
  outputFileTracingIncludes: {
    '/*': [
      '../../node_modules/.prisma/client/**/*',
      '../../node_modules/@prisma/client/**/*',
      '../../node_modules/.pnpm/@prisma+client@*/node_modules/.prisma/client/**/*',
      '../../node_modules/.pnpm/@prisma+client@*/node_modules/@prisma/client/**/*',
      '../../node_modules/.pnpm/@prisma+engines@*/node_modules/@prisma/engines/**/*',
    ],
  },
};

export default nextConfig;
