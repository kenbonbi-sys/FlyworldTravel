"use client"

import * as React from "react"
import { cn } from "cn"
import { Switch as SwitchPrimitive } from "radix-ui"

function Switch({
  className,
  ...props
}: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "peer inline-flex h-[24px] w-[42px] shrink-0 cursor-pointer items-center rounded-full bg-foreground/22 p-[3px] shadow-[inset_0_1px_3px_rgb(15_18_35/0.32)] transition-colors data-checked:bg-primary disabled:cursor-not-allowed disabled:opacity-50",
        className
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="pointer-events-none block size-[18px] rounded-full bg-primary-foreground shadow-[inset_0_-2px_2px_-1px_rgb(15_18_35/0.2),0_1px_3px_rgb(0_0_0/0.35)] transition-transform duration-200 data-checked:translate-x-[18px]"
      />
    </SwitchPrimitive.Root>
  )
}

export { Switch }
