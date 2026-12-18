import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { Hero } from "@/components/hero";
import { Features, SignUpCta } from "@/components/landing/features";

// Signed-in visitors are redirected to /dashboard by the auth proxy.
export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center">
      <div className="flex-1 w-full flex flex-col items-center">
        <Header />
        <div className="flex-1 w-full">
          <Hero />
          <Features />
          <SignUpCta />
        </div>
        <Footer />
      </div>
    </main>
  );
}
