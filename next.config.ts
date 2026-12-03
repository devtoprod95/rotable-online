import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  // Railway 배포용 Docker 이미지가 작은 standalone 서버를 쓰도록 한다.
  output: "standalone",
  cacheComponents: true,
  // 서버 대시보드의 시스템 정보(systeminformation)와 작업 큐(bullmq). 번들에 합치지 않고 Node 가 직접 불러온다.
  serverExternalPackages: ["systeminformation", "bullmq", "ioredis"],
  experimental: {
    // 루트 레이아웃이 둘((site), admin)이라 하나의 not-found 로 합칠 수 없다. 맞는 라우트가 없는 주소는 app/global-not-found.tsx 가 맡는다.
    globalNotFound: true,
  },
  partialPrefetching: true,
  // 브라우저 콘솔을 개발 서버 로그로 보내지 않는다.
  logging: {
    browserToTerminal: false,
  },
  turbopack: {
    rules: {
      "*.css": {
        // node_modules 의 CSS(관리자 Tabler)는 Tailwind 로더를 거치지 않는다.
        condition: { not: "foreign" },
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
