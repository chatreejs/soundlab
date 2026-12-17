/** A short line in a series color, for legends outside a chart */
const Swatch: React.FC<{ color: string }> = ({ color }) => (
  <span
    aria-hidden
    style={{
      display: 'inline-block',
      width: 14,
      height: 3,
      borderRadius: 2,
      background: color,
      verticalAlign: 'middle',
    }}
  />
);

export default Swatch;
