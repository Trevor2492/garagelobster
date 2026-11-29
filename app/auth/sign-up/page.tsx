import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { SignUpForm } from "@/components/sign-up-form";

export default function Page() {
  return (
    <main className="flex min-h-svh w-full flex-col items-center">
      <Header />
      <div className="flex flex-1 w-full items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-sm">
          <SignUpForm />
        </div>
      </div>
      <Footer />
    </main>
  );
}
