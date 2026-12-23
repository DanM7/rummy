import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: [
    "@rummy/card-engine",
    "@rummy/rummy-rules",
    "@rummy/shared-types",
    "@rummy/ai-opponents",
  ],
  webpack: (config) => {
    config.resolve.extensionAlias = {
      ".js": [".ts", ".tsx", ".js"],
    };
    return config;
  },
};

export default nextConfig;
