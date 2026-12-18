import * as React from 'react'

import { cn } from '@/lib/shared/utils'

// Design-system native select. The Radix Select in select.tsx is the
// custom dropdown for new surfaces; this wrapper exists for existing
// approved admin forms whose native select behavior (empty value,
// option lists, change events) and exact classes must be preserved
// while still going through a design-system component instead of a
// raw element. It adds only a visible keyboard focus ring.
function NativeSelect({ className, ...props }: React.ComponentProps<'select'>) {
  return (
    <select
      data-slot="native-select"
      className={cn(
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50',
        className,
      )}
      {...props}
    />
  )
}

export { NativeSelect }
