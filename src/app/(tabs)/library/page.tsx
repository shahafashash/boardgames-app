import { Plus } from "lucide-react";
import { BigButton, Empty, PageTitle } from "@/ui/kit";
import { EmptyShelf } from "@/ui/plates";

export default function LibraryPage() {
  return (
    <>
      <PageTitle>The Library</PageTitle>
      <Empty
        plate={<EmptyShelf />}
        title="No Games yet"
        action={
          <BigButton>
            <Plus size={20} aria-hidden /> Add a Game
          </BigButton>
        }
      >
        Add the Games your group has. Most are in the list already, so it&apos;s a name and a tap.
      </Empty>
    </>
  );
}
