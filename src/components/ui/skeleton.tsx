import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="skeleton"
      className={cn("xuong rounded-md", className)}
      {...props}
    />
  )
}

export { Skeleton }
