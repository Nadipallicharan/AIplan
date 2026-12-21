import {
  BarChart,
  Bar,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
} from "recharts";
export function Chart({
  rows,
  metric = "hours",
}: {
  rows: any[];
  metric?: string;
}) {
  return rows.length ? (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={rows}>
        <CartesianGrid vertical={false} strokeDasharray="4 5" stroke="#8883" />
        <XAxis dataKey="subject" fontSize={12} />
        <YAxis width={32} />
        <Tooltip contentStyle={{ color: "#202031" }} />
        <Bar dataKey={metric} fill="#8063ed" radius={[7, 7, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  ) : (
    <p>No study data in this period.</p>
  );
}
