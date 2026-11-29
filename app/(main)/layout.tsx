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
    <div className="flex h-dvh flex-col md:flex-row">
      <TabBar
        logSlot={
          <Suspense fallback={<LogButtonPlaceholder />}>
            <LogSlot />
          </Suspense>
        }
      />
      <div className="relative min-h-0 flex-1">{children}</div>
      <GlossTip />
    </div>
  );
}
