import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Single-origin Next.js server (pages + API routes on the same port).
  poweredByHeader: false,
  // Allow the hosted preview domain to load dev resources (HMR, fonts).
  allowedDevOrigins: ["*.airoapp.ai"],
  // Self-contained server output (server.js + traced node_modules): run it
  // directly with `node .next/standalone/server.js` on any Node.js host.
  output: "standalone",
};

export default nextConfig;
