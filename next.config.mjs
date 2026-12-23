/** @type {import('next').NextConfig} */
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

const nextConfig = {
  // 部署到子路径时设置 NEXT_PUBLIC_BASE_PATH（如 /school），本地开发不设置
  basePath,
  // 把前缀注入客户端包，供 appPath() 拼接手写 URL
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
  // 避免依赖可选的原生图片优化器（sharp）
  images: { unoptimized: true },
  reactStrictMode: true,
  experimental: {
    serverActions: {
      // 成长日记支持一次上传多张照片（单张 ≤2MB，单次总量 ≤8MB）。
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;
