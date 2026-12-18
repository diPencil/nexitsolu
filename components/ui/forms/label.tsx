'use client'

import * as React from 'react'
import * as LabelPrimitive from '@radix-ui/react-label'

import { cn } from '@/lib/shared/utils'

function Label({
  className,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof LabelPrimitive.Root> & {
  variant?: 'default' | 'bare'
}) {
  if (variant === 'bare') {
    return (
      <LabelPrimitive.Root data-slot="label" className={className} {...props} />
    )
  }
  return (
    <LabelPrimitive.Root
      data-slot="label"
      className={cn(
        'flex items-center gap-2 text-sm leading-none font-medium select-none group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50 peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
        className,
      )}
      {...props}
    />
  )
}

export { Label }
