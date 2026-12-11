export function ChipStack({ amount, size = "md" }: { amount: number; size?: "md" | "sm" }) {
  if (amount <= 0) return null;
  const chips = Math.min(6, Math.max(1, Math.ceil(amount / 100)));
  const cls = size === "sm" ? "w-4 h-4" : "w-5 h-5";
  const tones = ["chip", "chip-green", "chip-blue", "chip", "chip-green", "chip-blue"];
  return (
    <div className="flex flex-col-reverse items-center gap-0">
      {Array.from({ length: chips }).map((_, i) => (
        <div
          key={i}
          className={`${tones[i]} ${cls} rounded-full border border-slate-900 shadow-md`}
          style={{ marginTop: -6 }}
        />
      ))}
    </div>
  );
}
