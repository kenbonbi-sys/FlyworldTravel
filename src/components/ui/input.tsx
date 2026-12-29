import * as React from "react"
import { cn } from "cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "o-nhap min-h-10 w-full min-w-0 rounded-lg px-3 py-1.5 text-base font-normal md:text-[15px] pointer-coarse:min-h-11 disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    />
  )
}

export { Input }
