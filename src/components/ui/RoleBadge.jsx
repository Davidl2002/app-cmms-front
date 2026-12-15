import { ROLE_BADGE_CLASSES, ROLE_LABELS } from '../../utils/roles';

export default function RoleBadge({ rol, showFullLabel = false }) {
  const badgeClass = ROLE_BADGE_CLASSES[rol] || 'bg-slate-100 text-slate-700 border-slate-200';
  const text = showFullLabel ? ROLE_LABELS[rol] || rol : rol;

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeClass}`}
    >
      {text}
    </span>
  );
}
