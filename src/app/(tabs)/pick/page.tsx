import Link from "next/link";
import { Plus } from "lucide-react";
import { bigButton, Empty, PageTitle } from "@/ui/kit";
import { EmptyShelf } from "@/ui/plates";

export default function PickPage() {
  return (
    <>
      <PageTitle>Pick</PageTitle>
      <Empty
        plate={<EmptyShelf />}
        title="Nothing to pick from"
        action={
          <Link href="/library/add" className={bigButton}>
            <Plus size={20} aria-hidden /> Add a Game
          </Link>
        }
      >
        A Pick chooses between Games in the Library. Add two or more and start one here.
      </Empty>
    </>
  );
}
