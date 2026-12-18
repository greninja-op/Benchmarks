import { AIRPODS_FINISHES, type FinishId } from '../scene/finishes';

interface FinishPickerProps {
  activeFinishId: FinishId;
  isAuto: boolean;
  hidden: boolean;
  onSelectFinish: (id: FinishId) => void;
  onToggleAuto: () => void;
}

export function FinishPicker({
  activeFinishId,
  isAuto,
  hidden,
  onSelectFinish,
  onToggleAuto,
}: FinishPickerProps) {
  const active = AIRPODS_FINISHES.find((f) => f.id === activeFinishId) ?? AIRPODS_FINISHES[0];

  return (
    <div
      className={`finish-dock${hidden ? ' is-hidden' : ''}`}
      role="group"
      aria-label="Finish selector"
    >
      <span className="finish-label">{active.name}</span>
      <div className="finish-swatches">
        {AIRPODS_FINISHES.map((finish) => {
          const selected = !isAuto && finish.id === activeFinishId;
          return (
            <button
              key={finish.id}
              type="button"
              className={`finish-swatch${selected ? ' is-selected' : ''}`}
              aria-label={finish.name}
              title={finish.name}
              onClick={() => onSelectFinish(finish.id)}
            >
              <span
                className="finish-swatch-fill"
                style={{
                  background: `linear-gradient(145deg, ${finish.swatchTop} 0%, ${finish.swatchBottom} 100%)`,
                }}
              />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        className={`finish-auto-btn${isAuto ? ' is-active' : ''}`}
        onClick={onToggleAuto}
        title="Follow scroll color progression"
      >
        Auto
      </button>
    </div>
  );
}
