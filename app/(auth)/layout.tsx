import { GableLine } from "@/components/brand/gable-line";
import { Wordmark } from "@/components/brand/wordmark";

/** Sign-in and onboarding: no tab bar, the wordmark on top and the canal houses along the bottom. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="relative flex min-h-dvh flex-col bg-paper">
      <div className="tricolore" />
      <header className="safe-top px-5 pt-6">
        <Wordmark size="md" tagline />
      </header>
      <main className="relative z-10 mx-auto flex w-full max-w-sm flex-1 flex-col justify-center px-5 pt-8 pb-40">
        {children}
      </main>
      <GableLine className="pointer-events-none absolute inset-x-0 bottom-0 h-36 md:h-44" />
    </div>
  );
}
