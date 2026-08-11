import type { NextConfig } from "next";

const nextConfig: NextConfig = {
<<<<<<< HEAD
  ...(process.env.GITHUB_PAGES === "true"
    ? {
        output: "export" as const,
        basePath: "/DP-700-Exam-Simulator",
        assetPrefix: "/DP-700-Exam-Simulator/",
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
=======
  /* config options here */
>>>>>>> bd7a5ccd488456aae821a0dbac2669ee66cc0e2f
};

export default nextConfig;
