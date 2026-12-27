import { redirect } from "next/navigation";

// proxy.ts already redirects "/" to the right place; this is only a fallback.
export default function Home() {
  redirect("/login");
}
