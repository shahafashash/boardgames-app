import Link from "next/link";
import { ChevronLeft } from "lucide-react";

type Props = {
  title: string;
  href?: string;
  label?: string;
  /** Goes back the way one came; `href` is for when there is no such way (the page was opened here). */
  back?: boolean;
};

/** The top of a page under the Library: the way back, in place of the tab's own header. */
export function BackHeader({ title, href = "/library", label = "Library", back }: Props) {
  const onClick = back
    ? (event: React.MouseEvent) => {
        if (window.history.length < 2) return;
        event.preventDefault();
        window.history.back();
      }
    : undefined;
  return (
    <>
      <header className="sticky top-0 z-20 -mx-4 -mt-5 mb-5 flex h-[calc(env(safe-area-inset-top)+56px)] items-end border-b border-line bg-bg/90 px-4 pb-1.5 backdrop-blur lg:hidden">
        <Link href={href} onClick={onClick} className="-ml-2 flex h-11 items-center gap-0.5 pr-2 font-sc text-[16px] text-gold">
          <ChevronLeft size={22} aria-hidden /> {label}
        </Link>
        <span className="min-w-0 flex-1 truncate pr-16 pb-1.5 text-center font-sc text-[20px] font-bold tracking-wide">{title}</span>
      </header>
      <Link href={href} onClick={onClick} className="-mt-2 mb-4 hidden items-center gap-1 font-sc text-[16px] text-muted lg:inline-flex">
        <ChevronLeft size={17} aria-hidden /> {label}
      </Link>
    </>
  );
}
