import React from 'react'

/**
 * SkeletonLoader - Componente de skeleton loading reutilizable
 * Se adapta a la estructura real de cada componente mediante props y clases CSS
 */

export const SkeletonLoader = React.forwardRef<
  HTMLDivElement,
  {
    type?: 'card' | 'list' | 'image' | 'text' | 'stat' | 'profile' | 'grid' | 'header'
    width?: string | number
    height?: string | number
    className?: string
  }
>(({
  type = 'text',
  width,
  height,
  className,
}, ref) => {
  // Variantes de skeleton que imitan la estructura real de componentes
  const variantClasses: Record<string, string> = {
    card: 'skeleton card-skeleton min-h-24 sm:min-h-32 md:min-h-40',
    list: 'skeleton list-skeleton min-h-12 sm:min-h-16 px-3',
    image: 'skeleton image-skeleton h-24 w-full sm:h-32 md:h-40 aspect-square',
    text: 'skeleton text-skeleton h-4 w-1/3 sm:w-1/2 md:w-[70%]',
    stat: 'skeleton stat-skeleton h-20 py-3 px-4 text-xs',
    profile: 'skeleton profile-skeleton rounded-full h-16 w-16',
    grid: 'skeleton grid-skeleton grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3',
    header: 'skeleton header-skeleton h-14 px-4',
  }

  const baseClass = variantClasses[type as keyof typeof variantClasses] || variantClasses.text

  const style: React.CSSProperties = {}
  if (typeof width === 'number' || typeof width === 'string') {
    style.width = typeof width === 'number' ? `${width}px` : width
  }
  if (typeof height === 'number' || typeof height === 'string') {
    style.height = typeof height === 'number' ? `${height}px` : height
  }

  return (
    <div
      ref={ref}
      className={`${baseClass} ${className || ''}`}
      style={type !== 'grid' ? style : {}}
    />
  )
})

SkeletonLoader.displayName = 'SkeletonLoader'

/**
 * SkeletonAvatar - Para perfiles y elementos de usuario
 */
export const SkeletonAvatar = React.forwardRef<
  HTMLDivElement,
  { size?: 'sm' | 'md' | 'lg'; className?: string }
>(({
  size = 'md',
  className,
}, ref) => {
  const sizes = { sm: 'h-8 w-8', md: 'h-10 w-10', lg: 'h-14 w-14' }
  return (
    <div
      ref={ref}
      className={`skeleton profile-skeleton rounded-full ${sizes[size]} ${className || ''}`}
    />
  )
})

SkeletonAvatar.displayName = 'SkeletonAvatar'

/**
 * SkeletonShimmer - Skeletons con animación Shimmer horizontal
 * El brillo se desplaza de izquierda a derecha para dar sensación de movimiento
 */
export const SkeletonShimmer = React.forwardRef<
  HTMLDivElement,
  { width?: string | number; height?: string | number; className?: string }
>(({
  width,
  height,
  className,
}, ref) => {
  const style: React.CSSProperties = {}
  if (typeof width === 'number' || typeof width === 'string') {
    style.width = typeof width === 'number' ? `${width}px` : width
  }
  if (typeof height === 'number' || typeof height === 'string') {
    style.height = typeof height === 'number' ? `${height}px` : height
  }

  return (
    <div
      ref={ref}
      className={`skeleton shimmer ${className || ''}`}
      style={style}
    />
  )
})

SkeletonShimmer.displayName = 'SkeletonShimmer'

/**
 * SkeletonCard - Skeleton que imita exactamente una card/tarjeta
 */
export const SkeletonCard = React.forwardRef<
  HTMLDivElement,
  { className?: string; hasImage?: boolean }
>(({
  className,
  hasImage,
}, ref) => {
  return (
    <div
      ref={ref}
      className={`skeleton card-skeleton ${className || ''} ${hasImage ? 'has-image' : ''}`}
    >
      <div className="h-6 w-full rounded-md mb-3" />
      {hasImage && (
        <div className="h-24 w-full rounded-md mb-4 aspect-square" />
      )}
      <div className="h-6 w-2/3 rounded-md mb-2" />
      <div className="h-4 w-3/4 rounded-md mb-1" />
    </div>
  )
})

SkeletonCard.displayName = 'SkeletonCard'

/**
 * SkeletonTableRow - Skeleton para filas de tabla
 */
export const SkeletonTableRow = React.forwardRef<
  HTMLDivElement,
  { className?: string }
>(({
  className,
}, ref) => {
  return (
    <div
      ref={ref}
      className={`skeleton table-row-skeleton ${className || ''}`}
    >
      <div className="h-8 w-full rounded-md mb-2" />
      <div className="h-8 w-full rounded-md mb-2" />
      <div className="h-8 w-full rounded-md mb-2" />
    </div>
  )
})

SkeletonTableRow.displayName = 'SkeletonTableRow'