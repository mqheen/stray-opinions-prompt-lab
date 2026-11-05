import type { NextConfig } from "next";

// Cache Components is off on purpose: every route here reads the Supabase session
// and must show live data, so there is no static shell worth prerendering.
const nextConfig: NextConfig = {};

export default nextConfig;
