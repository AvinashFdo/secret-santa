import { redirect } from "next/navigation";

// No index page yet: send visitors to a demo personal link.
export default function Home() {
  redirect("/santa/demo");
}
