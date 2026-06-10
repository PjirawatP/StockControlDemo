const NEXT_PUBLIC_API_URL = process.env.NEXT_PUBLIC_API_URL



/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'stock_control_backend',
        port: '8000',
        pathname: '/files/images/**',
      },
    ],
  },
  async rewrites() {
    return [
      {
        source: '/files/:path*',
        destination: `${NEXT_PUBLIC_API_URL}/files/:path*`,
      },
    ]
  },
}

module.exports = nextConfig