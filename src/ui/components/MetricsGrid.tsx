import type { SessionMetrics } from '../../domain/types';
import { formatDuration, num, pct } from '../format';

export function MetricsGrid({ m }: { m: SessionMetrics }) {
  const items: [string, string, string?][] = [
    ['Velocidade', `${num(m.wpm, 1)} ppm`, `${num(m.cpm)} caracteres/min`],
    ['Precisão', pct(m.accuracy), `${m.immediateCorrections} imediatas · ${m.lateCorrections} tardias`],
    ['Teclas', String(m.keystrokes), `${m.typedChars} digitadas`],
    ['Apagamentos', String(m.deletions), `${m.deletedChars} caracteres removidos`],
    ['Tempo ativo', formatDuration(m.activeMs), `total ${formatDuration(m.elapsedMs)}`],
    ['Tamanho final', String(m.finalLength), 'caracteres'],
  ];
  return (
    <dl className="metrics">
      {items.map(([label, value, hint]) => (
        <div key={label} className="metric">
          <dt>{label}</dt>
          <dd>
            <span className="metric__value">{value}</span>
            {hint && <span className="metric__hint">{hint}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
