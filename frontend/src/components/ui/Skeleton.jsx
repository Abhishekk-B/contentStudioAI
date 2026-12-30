import { cn } from '@/utils/cn'

export function Skeleton({ className, ...props }) {
  return (
    <div
      className={cn('rounded-md skeleton-shimmer', className)}
      aria-hidden="true"
      {...props}
    />
  )
}
