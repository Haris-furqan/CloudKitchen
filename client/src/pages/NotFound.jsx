import { Link } from "react-router-dom";
import { SearchX } from "lucide-react";
import { buttonClass, EmptyState } from "../components/ui";

export default function NotFound() {
  return <main className="mx-auto max-w-xl px-4 py-16"><EmptyState icon={SearchX} title="Page not found" text="The page may have moved." action={<Link className={buttonClass()} to="/">Go home</Link>} /></main>;
}
