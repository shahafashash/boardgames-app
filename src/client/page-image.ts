// Where a Rule's page link goes: a screen showing the page image at the phone's width.

/** Page images are served under this path (`/api/rulebook-documents/:id/pages/:n`). */
export const PAGE_IMAGES = "/api/rulebook-documents/";

export function pageImageLink(p: { page: number; image: string }): string {
  return `/page-image?${new URLSearchParams({ src: p.image, page: String(p.page) })}`;
}
