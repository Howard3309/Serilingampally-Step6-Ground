import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  reactStrictMode: true,
  experimental: { optimizePackageImports: ["@react-three/drei", "lucide-react"] },
};
export default config;
