import type { NextConfig } from "next";

const config: NextConfig = {
  compiler: { styledComponents: true },
  outputFileTracingIncludes: { "/issues/[slug]/og.png": ["./assets/fonts/*.woff"] },
  poweredByHeader: false,
  // 개발 서버가 에이전트용 안내 파일을 저장소에 새로 만들지 않게 한다.
  agentRules: false,
  experimental: { agentUpgrade: false },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default config;
