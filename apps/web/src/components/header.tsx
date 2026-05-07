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

  if (pathname.startsWith("/teacher/dashboard")) return null;

  return (
    <div className="glass-strong">
      <div className="flex flex-row items-center justify-between px-4 py-2">
        <nav className="flex gap-1">
          {links.map(({ to, label }) => {
            const isActive =
              to === "/" ? pathname === to : pathname.startsWith(to);
            return (
              <Link
                key={to}
                href={to}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-smooth ${
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/50"
                }`}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <ModeToggle />
        </div>
      </div>
      <div className="h-px bg-gradient-to-r from-transparent via-border to-transparent" />
    </div>
  );
}
