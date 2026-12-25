import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["three"],
  // Keeps the corner free for the Motion demo button. Errors still pop up as usual.
  devIndicators: false,
  // `next dev` would otherwise drop helper files for AI tools into the project folder.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        // The baked 3D models only change when their build script is run.
        source: "/models/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }],
      },
    ];
  },
};

export default nextConfig;
