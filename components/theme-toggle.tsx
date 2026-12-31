"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";

export function ThemeToggle({ darkByDefault = false }: { darkByDefault?: boolean } = {}) {
  const { theme, setTheme } = useTheme();
  const dark = theme === "dark" || (darkByDefault && theme === "system");

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label="Toggle color theme"
      onClick={() => setTheme(dark ? "light" : "dark")}
    >
      <Sun className={darkByDefault ? "preview-sun size-4" : "size-4 dark:hidden"} />
      <Moon className={darkByDefault ? "preview-moon size-4" : "hidden size-4 dark:block"} />
    </Button>
  );
}
