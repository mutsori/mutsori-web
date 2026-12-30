export { BoardPostPage as default, boardPostMetadata as generateMetadata } from "@/_pages/board-post";

export const revalidate = 300;
/** 빌드할 때 만들지 않고, 처음 열릴 때 만들어 5분 동안 다시 쓴다. */
export const generateStaticParams = () => [];
