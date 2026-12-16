import { LiveProvider } from "@/ui/live";
import { SignedIn } from "@/ui/signed-in";
import { Shell } from "@/ui/shell";

export default function TabsLayout({ children }: LayoutProps<"/">) {
  return (
    <SignedIn>
      <LiveProvider>
        <Shell>{children}</Shell>
      </LiveProvider>
    </SignedIn>
  );
}
