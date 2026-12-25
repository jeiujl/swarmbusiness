/** Points to true north on a sheet that has been turned. Centered on 0,0. */
export function NorthArrow({ rotationDeg, size = 28 }: { rotationDeg: number; size?: number }) {
  const half = size / 2;
  const tip = -half + size * 0.24;
  const wing = size * 0.12;
  const base = tip + size * 0.34;
  const turn = (rotationDeg * Math.PI) / 180;
  const letterAt = half * 0.8;
  return (
    <>
      <g
        transform={`rotate(${rotationDeg})`}
        fill="none"
        stroke="currentColor"
        strokeWidth={0.9}
        strokeLinejoin="round"
      >
        <path d={`M0 ${half}V${base - wing * 0.6}`} />
        <path d={`M0 ${tip}L${wing} ${base}L0 ${base - wing * 0.6}Z`} fill="currentColor" />
        <path d={`M0 ${tip}L${-wing} ${base}L0 ${base - wing * 0.6}Z`} fill="var(--paper)" />
      </g>
      <text
        x={Math.sin(turn) * letterAt}
        y={-Math.cos(turn) * letterAt + size * 0.09}
        fontSize={Math.max(11, size * 0.28)}
        fontWeight={600}
        textAnchor="middle"
        fill="currentColor"
        className="font-serif"
      >
        N
      </text>
    </>
  );
}
