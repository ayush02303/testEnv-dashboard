import { smeLegendConfig } from '@/config';
import { useDashboardStore } from '@/store/useDashboardStore';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export function PersonaSwitcher() {
  const activePersonaId = useDashboardStore((s) => s.activePersonaId);
  const setActivePersona = useDashboardStore((s) => s.setActivePersona);

  return (
    <Select value={activePersonaId} onValueChange={setActivePersona}>
      <SelectTrigger className="w-[220px]">
        <SelectValue placeholder="Select persona" />
      </SelectTrigger>
      <SelectContent>
        {smeLegendConfig.legends.map((legend) => (
          <SelectItem key={legend.id} value={legend.id}>
            {legend.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
