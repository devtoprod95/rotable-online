import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Railway 배포용 Docker 이미지가 작은 standalone 서버를 쓰도록 한다.
  output: "standalone",
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
