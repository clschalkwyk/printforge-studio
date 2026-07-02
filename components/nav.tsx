"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  Activity,
  Boxes,
  Home,
  Images,
  Package,
  PersonStanding,
  Shirt,
  User,
  Wand2,
} from "lucide-react";

const links = [
  { href: "/", label: "Dashboard", icon: Home },
  { href: "/designs", label: "Designs", icon: Shirt },
  { href: "/shirts", label: "T-shirts", icon: Package },
  { href: "/models", label: "Models", icon: User },
  { href: "/poses", label: "Poses", icon: PersonStanding },
  { href: "/generate", label: "Generate", icon: Wand2 },
  { href: "/gallery", label: "Gallery", icon: Images },
];

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname.startsWith(href);
}

export function Nav() {
  const pathname = usePathname();

  return (
    <>
      <aside className="hidden min-h-screen border-r bg-card lg:flex lg:flex-col">
        <div className="border-b px-5 py-4">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Boxes className="size-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold leading-5">
                SkullStock
              </span>
              <span className="block text-xs text-muted-foreground">
                Asset operations
              </span>
            </span>
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Main">
          {links.map((link) => {
            const Icon = link.icon;
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <Icon className="h-4 w-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t p-4">
          <div className="rounded-md border bg-muted/40 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium">Workspace</p>
                <p className="text-xs text-muted-foreground">Local run</p>
              </div>
              <span className="flex items-center gap-1.5 text-xs text-emerald-700">
                <Activity className="size-3.5" />
                Ready
              </span>
            </div>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2 text-sm font-semibold">
            <span className="flex size-8 items-center justify-center rounded-md bg-primary text-primary-foreground">
              <Boxes className="size-4" />
            </span>
            SkullStock
          </Link>
          <span className="text-xs text-muted-foreground">Local run</span>
        </div>
        <nav
          className="flex gap-1 overflow-x-auto border-t px-2 py-2"
          aria-label="Main"
        >
          {links.map((link) => {
            const Icon = link.icon;
            const active = isActive(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "flex shrink-0 items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
                  active
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground"
                )}
              >
                <Icon className="size-4" />
                {link.label}
              </Link>
            );
          })}
        </nav>
      </header>
    </>
  );
}
