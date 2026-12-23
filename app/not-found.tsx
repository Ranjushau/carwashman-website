import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";

export default function NotFound() {
  return <main className="wrap content-page narrow-main missing-page" data-reveal="text"><ThemeToggle /><h1>Page not found</h1><p>Return home to explore doorstep vehicle wash packages.</p><Link className="button button-dark" href="/">Go to home</Link></main>;
}

