import { CardSprite } from "@/components/CardSprite";
import { sortHandKeys, type HandSortMode } from "@/lib/sort-hand";

type Props = {
  keys: string[];
  sortMode: HandSortMode;
  interactive: boolean;
  selected: Set<string>;
  onToggle: (key: string) => void;
};

export function PlayerHand({ keys, sortMode, interactive, selected, onToggle }: Props) {
  const ordered = sortHandKeys(keys, sortMode);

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
