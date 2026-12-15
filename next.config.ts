import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Otherwise `next dev` writes its own notes into CLAUDE.md and AGENTS.md.
  agentRules: false,
  devIndicators: false,
  // Phones open the dev server by the laptop's address or name; without this pages never hydrate.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*", "*.local"],
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};

export default nextConfig;
