import { environmentConfig } from '@/config';
import { useDashboardStore } from '@/store/useDashboardStore';
import { Badge } from '@/components/ui/badge';

export function EnvironmentBadge() {
  const environment = useDashboardStore((s) => s.environment);
  const descriptor = environmentConfig.environments[environment];

  return (
    <Badge
      variant="outline"
      className="uppercase tracking-wide"
      style={{ borderColor: descriptor.color, color: descriptor.color }}
    >
      {descriptor.label}
    </Badge>
  );
}
