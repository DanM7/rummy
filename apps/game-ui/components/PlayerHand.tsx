import { CardSprite } from "@/components/CardSprite";
import { organizeHandKeys } from "@/lib/sort-hand";

type Props = {
  keys: string[];
  interactive: boolean;
  selected: Set<string>;
  onToggle: (key: string) => void;
};

export function PlayerHand({ keys, interactive, selected, onToggle }: Props) {
  const ordered = organizeHandKeys(keys);

  return (
    <div className="flex flex-wrap gap-2">
      {ordered.map((key) => (
        <CardSprite
          key={key}
          cardKey={key}
          compact
          selected={selected.has(key)}
          asStatic={!interactive}
          onClick={interactive ? () => onToggle(key) : undefined}
        />
      ))}
    </div>
  );
}
