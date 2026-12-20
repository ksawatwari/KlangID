import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['motion'],
  typescript: { ignoreBuildErrors: false },
  images: { remotePatterns: [{ protocol: 'https', hostname: 'firebasestorage.googleapis.com', pathname: '/**' }] },
};

export default nextConfig;
