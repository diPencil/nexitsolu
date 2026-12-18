/* From Uiverse.io by vinodjangid07 - https://uiverse.io/vinodjangid07/curly-crab-71
MIT License, Copyright (c) vinodjangid07 (Vinod Jangid) */
import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cva, type VariantProps } from 'class-variance-authority'

import { cn } from '@/lib/shared/utils'

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg text-sm font-medium transition-all focus:outline-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:ring-2 focus-visible:ring-accent/50",
  {
    variants: {
      variant: {
        default: '',
        destructive: 'bg-destructive text-destructive-foreground hover:opacity-90',
        outline: 'border border-border-color bg-transparent hover:bg-accent/5 hover:text-accent',
        secondary: 'border border-border-color bg-transparent hover:bg-accent/5 hover:text-accent', /* User requested secondary to be outline style */
        ghost: 'hover:bg-accent/5 hover:text-accent',
        link: 'text-accent underline-offset-4 hover:underline',
        bare: '',
      },
      size: {
        default: 'h-10 px-6 py-2',
        sm: 'h-9 px-4 text-xs',
        lg: 'h-12 px-8 text-base',
        display: '',
        icon: 'size-10',
        'icon-sm': 'size-9',
        'icon-lg': 'size-12',
      },
    },
    compoundVariants: [
      { variant: 'default', size: 'default', className: 'nexit-primary' },
      { variant: 'default', size: 'sm', className: 'nexit-primary nexit-primary-sm' },
      { variant: 'default', size: 'lg', className: 'nexit-primary nexit-primary-lg' },
      { variant: 'default', size: 'display', className: 'nexit-primary nexit-primary-display' },
      { variant: 'default', size: ['icon', 'icon-sm', 'icon-lg'], className: 'bg-accent text-primary-foreground hover:opacity-90 shadow-sm' },
    ],
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  },
)

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<'button'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot : 'button'

  // The bare variant renders exactly the caller classes (plus a
  // visible keyboard focus ring) so approved admin surfaces keep
  // their look while using the design-system component.
  if (variant === 'bare') {
    return (
      <Comp
        data-slot="button"
        className={cn(
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
          className,
        )}
        {...props}
      />
    )
  }

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
