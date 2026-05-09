import * as React from "react"
import { Input as InputPrimitive } from "@base-ui/react/input"

import { cn } from "@my-better-t-app/ui/lib/utils"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <InputPrimitive
      type={type}
      data-slot="input"
      className={cn(
        "h-11 w-full min-w-0 rounded-lg border border-hairline bg-transparent px-3 py-[12px] text-sm tracking-[-0.16px] transition-all outline-none file:inline-flex file:h-6 file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-stone focus-visible:border-fb-blue focus-visible:ring-2 focus-visible:ring-fb-blue/20 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-surface-soft disabled:opacity-50 aria-invalid:border-critical-strong aria-invalid:ring-1 aria-invalid:ring-critical-strong/20 md:text-sm dark:bg-input/30 dark:disabled:bg-input/80 dark:aria-invalid:border-critical-strong/50 dark:aria-invalid:ring-critical-strong/40",
        className
      )}
      {...props}
    />
  )
}

export { Input }
