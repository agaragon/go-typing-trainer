import { useId, useMemo, useState } from 'react';
import { aggregateHeatmap, heatLevel, heatValue, maxHeat, type HeatView } from '../../domain/heatmap';
import type { KeyboardLayout } from '../../domain/layouts';
import type { CharStats } from '../../domain/types';
import { charLabel } from '../format';

interface Props {
  stats: CharStats;
  layout: KeyboardLayout;
  title?: string;
}

const VIEW_LABEL: Record<HeatView, string> = {
  usage: 'Mais usadas',
  errors: 'Mais apagadas',
};

/**
 * Keyboard heatmap. Colour is never the only channel: every key is a button whose
 * accessible name carries the counts, selecting it shows the details, and the
 * "show numbers" toggle prints the value on each key.
 */
export function KeyboardHeatmap({ stats, layout, title = 'Mapa de calor' }: Props) {
  const [view, setView] = useState<HeatView>('usage');
  const [selected, setSelected] = useState<string | null>(null);
  const [showNumbers, setShowNumbers] = useState(false);
  const headingId = useId();

  const heat = useMemo(() => aggregateHeatmap(stats, layout), [stats, layout]);
  const max = maxHeat(heat, view);
  const selectedHeat = selected ? heat.keys[selected] : undefined;
  const selectedLabel = selected ? findLabel(layout, selected) : '';
  const unmapped = Object.entries(heat.unmapped);

  return (
    <section className={`heatmap heatmap--${layout.kind}`} aria-labelledby={headingId}>
      <div className="heatmap__header">
        <h3 id={headingId}>{title}</h3>
        <div className="segmented" role="group" aria-label="Visão do mapa">
          {(Object.keys(VIEW_LABEL) as HeatView[]).map((v) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}>
              {VIEW_LABEL[v]}
            </button>
          ))}
        </div>
        <label className="checkbox">
          <input type="checkbox" checked={showNumbers} onChange={(e) => setShowNumbers(e.target.checked)} />
          Mostrar números
        </label>
      </div>

      <div className="heatmap__panels">
        {layout.panels.map((panel) => (
          <div key={panel.id} className="kb-panel">
            {layout.panels.length > 1 && <h4 className="kb-panel__title">{panel.name}</h4>}
            {panel.rows.map((row, i) => (
              <div key={i} className="kb-row">
                {row.map((key, j) => {
                  const value = heatValue(heat.keys[key.id], view);
                  const level = heatLevel(value, max);
                  const label = key.label.replace('\n', ' ');
                  return (
                    <button
                      key={`${key.id}-${j}`}
                      type="button"
                      className={`kb-key heat-${level}${selected === key.id ? ' is-selected' : ''}`}
                      style={{ flexGrow: key.width ?? 1 }}
                      aria-label={`${label}: ${value} ${view === 'usage' ? 'usos' : 'apagados'}`}
                      aria-pressed={selected === key.id}
                      onClick={() => setSelected(selected === key.id ? null : key.id)}
                    >
                      <span className="kb-key__label">{key.label}</span>
                      {showNumbers && value > 0 && <span className="kb-key__value">{value}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        ))}
      </div>

      <div className="heatmap__legend" aria-hidden="true">
        <span>menos</span>
        {[0, 1, 2, 3, 4, 5].map((l) => (
          <span key={l} className={`legend-swatch heat-${l}`} />
        ))}
        <span>mais</span>
      </div>

      <div className="heatmap__details" aria-live="polite">
        {selected ? (
          <p>
            <strong>{selectedLabel}</strong>: {selectedHeat?.typed ?? 0} caracteres
            {selectedHeat?.withModifier ? ` (${selectedHeat.withModifier} com Shift/troca de página)` : ''}
            {selectedHeat?.asModifier ? `, usada ${selectedHeat.asModifier}× como modificador` : ''},{' '}
            {selectedHeat?.deleted ?? 0} apagados.
          </p>
        ) : (
          <p className="muted">Selecione uma tecla para ver os valores.</p>
        )}
        <p className="muted">
          Backspace: {heat.backspacePresses} · Delete: {heat.deletePresses}
          {unmapped.length > 0 &&
            ` · Fora do layout: ${unmapped.map(([ch, c]) => `${charLabel(ch)} (${c.typed})`).join(', ')}`}
        </p>
      </div>
    </section>
  );
}

function findLabel(layout: KeyboardLayout, id: string): string {
  for (const p of layout.panels)
    for (const row of p.rows) for (const k of row) if (k.id === id) return k.label.replace('\n', ' ');
  return id;
}
