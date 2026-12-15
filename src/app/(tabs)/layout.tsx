import { SignedIn } from "@/ui/signed-in";
import { Shell } from "@/ui/shell";

export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <SignedIn>
      <Shell>{children}</Shell>
    </SignedIn>
  );
}
