import { Suspense } from "react";
import { LogButton, LogButtonPlaceholder, TabBar } from "@/components/nav/tab-bar";
import { GlossTip } from "@/components/ui/gloss-tip";
import { sessionLoggingEnabled } from "@/flags";

async function LogSlot() {
  const enabled = await sessionLoggingEnabled();
  return enabled ? <LogButton /> : <LogButtonPlaceholder />;
}

export default function MainLayout({ children }: LayoutProps<"/">) {
  return (
    // A fixed box, not h-dvh: it always matches the viewport, so the tab bar and the content can't drift apart on phones.
    <div className="fixed inset-0 flex flex-col md:flex-row">
      <TabBar
        logSlot={
          <Suspense fallback={<LogButtonPlaceholder />}>
            <LogSlot />
          </Suspense>
        }
      />
      <div className="relative min-h-0 flex-1">
        {children}
        <GlossTip />
      </div>
    </div>
  );
}
