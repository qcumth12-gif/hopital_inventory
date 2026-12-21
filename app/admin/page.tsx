import { redirect } from "next/navigation";

/** The old "ศูนย์ควบคุม" page showed the same overview as the home page; old links land there. */
export default function Page() {
  redirect("/");
}
