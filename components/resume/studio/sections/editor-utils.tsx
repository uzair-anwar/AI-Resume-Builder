export function lineLabel(current: number, max: number) {
  const over = current > max;
  return (
    <span className={over ? "text-rose-600 text-xs" : "text-zinc-500 text-xs"}>
      {current}/{max} lines
    </span>
  );
}
