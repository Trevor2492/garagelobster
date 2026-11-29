import { Header } from "@/components/header";
import { Footer } from "@/components/footer";
import { LoginForm } from "@/components/login-form";

export default function Page() {
  return (
    <main className="flex min-h-svh w-full flex-col items-center">
      <Header />
      <div className="flex flex-1 w-full flex-col items-center justify-center p-6 md:p-10 gap-5">
        <div className="w-full max-w-sm">
          <LoginForm />
        </div>
      </div>
      <Footer />
    </main>
  );
}
