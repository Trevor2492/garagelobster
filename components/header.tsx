import { AuthButton } from "@/components/auth-button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import Link from "next/link";
import { Suspense } from "react";

export function Header() {
  return (
    <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
      <div className="w-full max-w-5xl flex justify-between items-center p-3 px-5 text-sm">
        <div className="flex gap-5 items-center font-semibold">
          <Link href={"/"} className="flex items-center gap-2">
            <span className="text-2xl leading-none" aria-hidden>🦞</span>
            Garage Lobster
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <Suspense>
            <ThemeSwitcher />
            <AuthButton />
          </Suspense>
        </div>
      </div>
    </nav>
  );
}
