"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { ModeToggle } from "./mode-toggle";

export default function Header() {
  const pathname = usePathname();

  const links = [
    { to: "/", label: "Home" },
    { to: "/student", label: "Student" },
    { to: "/teacher", label: "Teacher" },
  ] as const;

  const showStudentLogin = pathname.startsWith("/student") && pathname !== "/student/login";

  return (
    <div>
      <div className="flex flex-row items-center justify-between px-2 py-1">
        <nav className="flex gap-4 text-lg">
          {links.map(({ to, label }) => (
            <Link
              key={to}
              href={to}
              className={to === "/" ? (pathname === to ? "font-semibold" : "") : pathname.startsWith(to) ? "font-semibold" : ""}
            >
              {label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <ModeToggle />
        </div>
      </div>
      <hr />
    </div>
  );
}
