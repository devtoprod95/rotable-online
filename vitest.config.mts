import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

const src = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * 자동 테스트 설정. 테스트 파일은 tests/ 아래 *.test.ts.
 * 실행: npm test            (전체를 한 번 돌리고 끝낸다)
 *       npm run test:watch  (파일을 고칠 때마다 다시 돌린다)
 *       npx vitest run tests/flow-signup.test.ts  (한 파일만)
 *
 * 기능 테스트는 같은 DB 서버의 테스트 전용 스키마(public_online_test)를 쓴다(tests/setup/global.ts 가 만들고 마이그레이션을 적용한다).
 * 한 DB 를 같이 쓰므로 파일을 한 번에 하나씩 실행한다.
 */
export default defineConfig({
  resolve: {
    alias: {
      "@":          src("./src"),
      "server-only": src("./tests/stubs/server-only.ts"),
    },
  },
  test: {
    include:         ["tests/**/*.test.ts"],
    environment:     "node",
    globalSetup:     ["tests/setup/global.ts"],
    setupFiles:      ["tests/setup/env.ts", "tests/setup/mocks.ts"],
    fileParallelism: false,
    testTimeout:     60_000,
    hookTimeout:     120_000,
  },
});
