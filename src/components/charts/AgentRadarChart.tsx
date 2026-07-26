import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

interface RadarPoint {
  metric: string;
  [key: string]: string | number;
}

interface AgentRadarChartProps {
  data: RadarPoint[];
  series: { key: string; label: string; color: string }[];
  height?: number;
}

export function AgentRadarChart({ data, series, height = 260 }: AgentRadarChartProps) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <RadarChart data={data}>
        <PolarGrid />
        <PolarAngleAxis dataKey="metric" tick={{ fontSize: 11 }} />
        <PolarRadiusAxis angle={30} domain={[0, 1]} tick={{ fontSize: 10 }} />
        <Tooltip contentStyle={{ fontSize: 12 }} />
        {series.map((s) => (
          <Radar key={s.key} name={s.label} dataKey={s.key} stroke={s.color} fill={s.color} fillOpacity={0.3} />
        ))}
      </RadarChart>
    </ResponsiveContainer>
  );
}
