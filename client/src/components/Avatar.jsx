import { avatarTint, getInitials } from '../utils/format';

export default function Avatar({ user, size = 36, className = '' }) {
  const name = user?.name || 'Student';
  const style = { width: size, height: size, fontSize: Math.max(10, Math.round(size * 0.36)) };

  if (user?.avatar) {
    return (
      <img
        src={user.avatar}
        alt={name}
        style={style}
        className={`rounded-full object-cover shrink-0 border border-[var(--border)] bg-[var(--surface-muted)] ${className}`}
      />
    );
  }

  const tint = avatarTint(name);
  return (
    <div
      style={{ ...style, backgroundColor: tint.bg, color: tint.ink }}
      className={`rounded-full flex items-center justify-center font-bold shrink-0 select-none ${className}`}
      aria-label={name}
    >
      {getInitials(name)}
    </div>
  );
}
