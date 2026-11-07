import styles from './Avatar.module.css'

type Size = 'sm' | 'md' | 'lg'

interface AvatarProps {
  name: string
  color: string
  size?: Size
}

export function Avatar({ name, color, size = 'md' }: AvatarProps) {
  return (
    <div
      className={`${styles.avatar} ${styles[size]}`}
      style={{ background: color }}
      aria-label={name}
    >
      {name.charAt(0).toUpperCase()}
    </div>
  )
}

interface AvatarStackProps {
  guests: { id?: number; name: string; color: string }[]
  size?: Size
  max?: number
}

export function AvatarStack({ guests, size = 'sm', max = 5 }: AvatarStackProps) {
  const visible = guests.slice(0, max)
  return (
    <div className={styles.stack}>
      {visible.map((g) => (
        <Avatar key={g.id ?? g.name} name={g.name} color={g.color} size={size} />
      ))}
    </div>
  )
}
