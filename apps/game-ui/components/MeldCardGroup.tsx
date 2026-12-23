import type { RulesConfig } from "@rummy/rummy-rules";
import { orderMeldKeysForDisplay } from "@rummy/rummy-rules";
import { CardSprite } from "@/components/CardSprite";

type Props = {
  keys: string[];
  rules: RulesConfig;
  compact?: boolean;
};

export function MeldCardGroup({ keys, rules, compact = true }: Props) {
  const ordered = orderMeldKeysForDisplay(keys, rules);
  return (
    <div className="inline-flex flex-nowrap flex-row items-end gap-0.5">
      {ordered.map((k) => (
        <CardSprite key={k} cardKey={k} compact={compact} asStatic />
      ))}
    </div>
  );
}
