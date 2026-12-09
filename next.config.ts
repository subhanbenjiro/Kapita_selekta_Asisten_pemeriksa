import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdf-parse memuat berkas PDF di sisi server; jangan di-bundle.
  serverExternalPackages: ["pdf-parse"],
};

export default nextConfig;
