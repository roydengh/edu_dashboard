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
      <div className="flex flex-row items-center justify-between px-6 py-2.5">
        <nav className="flex gap-1">
          {links.map(({ to, label }) => {
            const isActive =
              to === "/" ? pathname === to : pathname.startsWith(to);
            return (
              <Link
                key={to}
                href={to}
                className={`px-4 py-1.5 rounded-[100px] text-sm font-bold tracking-[-0.14px] transition-smooth ${
                  isActive
                    ? "bg-primary text-primary-foreground"
                    : "text-steel hover:text-ink-deep hover:bg-surface-soft"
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
      <div className="h-px bg-gradient-to-r from-transparent via-hairline-soft to-transparent" />
    </div>
  );
}
