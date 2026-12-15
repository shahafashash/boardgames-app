import Link from "next/link";
import { Library } from "lucide-react";
import { bigButton, Empty, PageTitle } from "@/ui/kit";
import { BlankPage } from "@/ui/plates";

export default function ChatsPage() {
  return (
    <>
      <PageTitle>Chats</PageTitle>
      <Empty
        plate={<BlankPage />}
        title="No Chats yet"
        action={
          <Link href="/library" className={bigButton}>
            <Library size={19} aria-hidden /> Choose a Game to ask about
          </Link>
        }
      >
        Ask about a rule and the answer is kept here, for everyone to read or pick up again next week.
      </Empty>
    </>
  );
}
