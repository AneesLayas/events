import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow any device on the local 192.168.x.x network to connect during development.
  // This covers phones, tablets, and other PCs without needing to add each IP manually.
  allowedDevOrigins: ["192.168.*.*", "192.168.*", "localhost"],
};

export default nextConfig;
