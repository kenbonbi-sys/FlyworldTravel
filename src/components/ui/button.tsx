import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// khoi-dam, khoi-sang là hai mặt có bề dày khai báo trong src/app/globals.css. Bấm xuống thì mặt nút lún vào
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center rounded-full leading-tight font-medium whitespace-nowrap no-underline transition-[background-color,box-shadow,opacity,translate] duration-100 select-none active:not-disabled:translate-y-px disabled:cursor-default disabled:opacity-45 [&_svg]:pointer-events-none [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "khoi-dam hover:not-disabled:[--mat:light-dark(#2c2e36,#fbfaf7)] active:not-disabled:shadow-(--khoi-lun)!",
        outline: "khoi-sang text-foreground hover:not-disabled:[--mat-duoi:light-dark(#eeece8,#2c2d33)] hover:not-disabled:[--mat-tren:light-dark(#f7f6f3,#34353c)] active:not-disabled:shadow-(--khoi-lun)!",
        destructive: "khoi-sang text-destructive [--canh-ben:color-mix(in_oklab,transparent,var(--destructive)_34%)] [--canh-duoi:color-mix(in_oklab,transparent,var(--destructive)_55%)] [--canh-tren:color-mix(in_oklab,transparent,var(--destructive)_26%)] hover:not-disabled:[--mat-duoi:color-mix(in_oklab,var(--card),var(--destructive)_9%)] active:not-disabled:shadow-(--khoi-lun)!",
        ghost: "hover:not-disabled:bg-foreground/6",
        link: "text-foreground underline-offset-4 hover:underline",
      },
      size: {
        default: "min-h-10 gap-2 px-[18px] py-2 text-[15px] pointer-coarse:min-h-11",
        sm: "min-h-8 gap-1.5 px-3 py-1 text-sm pointer-coarse:min-h-9",
        lg: "min-h-12 gap-2 px-6 py-3 text-base",
        icon: "size-10",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
