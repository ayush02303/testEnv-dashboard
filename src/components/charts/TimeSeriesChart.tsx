import { Area, AreaChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

interface SeriesPoint {
  [key: string]: string | number | undefined;
}

interface TimeSeriesChartProps {
  data: SeriesPoint[];
  xKey: string;
  series: { key: string; label: string; color: string }[];
  variant?: 'line' | 'area';
  yDomain?: [number, number];
  height?: number;
}

export function TimeSeriesChart({ data, xKey, series, variant = 'line', yDomain, height = 240 }: TimeSeriesChartProps) {
  const Chart = variant === 'area' ? AreaChart : LineChart;

  return (
    <ResponsiveContainer width="100%" height={height}>
      <Chart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis dataKey={xKey} tick={{ fontSize: 11 }} minTickGap={24} />
        <YAxis tick={{ fontSize: 11 }} domain={yDomain ?? ['auto', 'auto']} width={40} />
        <Tooltip contentStyle={{ fontSize: 12 }} />
        {series.map((s) =>
          variant === 'area' ? (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              fill={s.color}
              fillOpacity={0.15}
            />
          ) : (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color}
              strokeWidth={2}
              dot={false}
            />
          ),
        )}
      </Chart>
    </ResponsiveContainer>
  );
}
