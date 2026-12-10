// A Rulebook page image, scaled to fit the phone's width (pinch to zoom in).
// Rules link here rather than to the bare PNG, which opens at its full size.

import { PAGE_IMAGES } from "@/client/page-image";

export default async function PageImage({ searchParams }: { searchParams: Promise<{ src?: string; page?: string }> }) {
  const { src, page } = await searchParams;
  if (!src || !src.startsWith(PAGE_IMAGES)) return <p>No such page.</p>;
  const title = page ? `Page ${page}` : "Rulebook page";
  return (
    <main>
      <h1>{title}</h1>
      <img src={src} alt={title} style={{ display: "block", width: "100%", height: "auto" }} />
    </main>
  );
}
