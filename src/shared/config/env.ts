export const SITE_NAME = "뭇소리";
export const DISCLAIMER = "뭇소리에 스스로 참여한 사람들의 의견이며, 전체 국민의 여론을 대표하지 않아요.";

/** 페이지가 alternates를 따로 쓰면 레이아웃 값이 사라지므로 함께 넣는다. */
export const FEED = { "application/rss+xml": "/feed.xml" };

const vercelHost = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const SITE_URL = (process.env.SITE_URL || (vercelHost ? `https://${vercelHost}` : "http://localhost:3000")).replace(/\/$/, "");

/** 데이터베이스를 연결하기 전에는 가상 숫자를 섞어 보여주는 시험판으로 동작한다. */
export const IS_DEMO = !process.env.DATABASE_URL;
/** 정식 공개 전에는 실제 데이터베이스를 써도 검색에 나오지 않게 막는다. */
export const SEARCHABLE = !IS_DEMO && process.env.SEARCH_INDEX === "1";
/** 구글 애널리틱스 측정 ID. 비우면 방문 통계를 보내지 않는다. */
export const GA_ID = process.env.GA_ID?.match(/^G-[A-Z0-9]+$/)?.[0];
export const HAS_KAKAO = Boolean(process.env.KAKAO_REST_API_KEY && process.env.KAKAO_CLIENT_SECRET);
/** 카카오 없이 들어가는 시험용 로그인은 개발 환경에서만 열린다. */
export const HAS_DEMO_LOGIN = process.env.NODE_ENV === "development" && IS_DEMO;

const repo = process.env.FRONTEND_REPO_URL?.trim();
export const FRONTEND_REPO_URL = repo && /^https:\/\/github\.com\/[a-z\d-]+\/(?!\.{1,2}\/?$)[\w.-]+\/?$/i.test(repo)
  ? repo.replace(/\/$/, "")
  : undefined;
