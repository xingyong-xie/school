/**
 * 部署到子路径时的前缀（构建时由 NEXT_PUBLIC_BASE_PATH 注入，本地开发为空）。
 * Next 的 <Link>、redirect() 会自动带上 basePath，但手写的 <img>/接口 URL 不会，需要用它包一层。
 */
export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH || "";

export function appPath(path: string): string {
  if (!BASE_PATH) return path;
  return `${BASE_PATH}${path.startsWith("/") ? path : `/${path}`}`;
}
