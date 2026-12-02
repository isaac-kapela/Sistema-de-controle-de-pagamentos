import React from 'react';

const DAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const HOURS = [7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23];

function aggColor(count, total) {
  if (count === 0) return { bg: '#14532d', fg: '#86efac', border: '#166534' }; // Todos livres (Verde)
  const ratio = count / Math.max(total, 1);
  if (ratio <= 0.25) return { bg: '#166534', fg: '#bbf7d0', border: '#22c55e33' }; // Poucos ocupados
  if (ratio <= 0.5) return { bg: '#854d0e', fg: '#fef08a', border: '#eab30833' }; // Metade ocupada
  if (ratio <= 0.75) return { bg: '#9a3412', fg: '#fed7aa', border: '#f9731633' }; // Maioria ocupada
  return { bg: '#7f1d1d', fg: '#fecaca', border: '#ef444433' }; // Todos ocupados (Vermelho)
}

export default function ScheduleGrid({
  mode = 'individual',
  slots = [],
  aggregate = {},
  total = 0,
  editable = false,
  onToggle,
}) {
  const slotSet = new Set(slots.map((s) => `${s.day}-${s.hour}`));

  return (
    <div style={styles.container}>
      <div style={styles.tableWrapper}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.thHour}>Horário</th>
              {DAYS.map((d, i) => (
                <th key={i} style={styles.thDay}>
                  {d}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {HOURS.map((h) => (
              <tr key={h} style={styles.row}>
                <td style={styles.tdHour}>{String(h).padStart(2, '0')}:00</td>
                {DAYS.map((_, d) => {
                  const key = `${d}-${h}`;

                  if (mode === 'aggregate') {
                    const count = aggregate[key] || 0;
                    const { bg, fg, border } = aggColor(count, total);
                    return (
                      <td
                        key={d}
                        style={{
                          ...styles.tdCell,
                          backgroundColor: bg,
                          color: fg,
                          borderColor: border,
                        }}
                        title={`${count} de ${total} ocupado(s) às ${h}:00 (${DAYS[d]})`}
                      >
                        <span style={styles.aggBadge}>{count}</span>
                      </td>
                    );
                  }

                  // individual mode
                  const filled = slotSet.has(key);
                  return (
                    <td
                      key={d}
                      style={{
                        ...styles.tdCell,
                        backgroundColor: filled ? '#1d4ed8' : 'rgba(255, 255, 255, 0.02)',
                        borderColor: filled ? '#3b82f6' : 'rgba(255, 255, 255, 0.08)',
                        cursor: editable ? 'pointer' : 'default',
                      }}
                      onClick={() => editable && onToggle && onToggle(d, h)}
                      title={
                        editable
                          ? filled
                            ? `Ocupado às ${h}:00 (${DAYS[d]}). Clique para liberar.`
                            : `Livre às ${h}:00 (${DAYS[d]}). Clique para marcar ocupado.`
                          : filled
                          ? `Ocupado às ${h}:00 (${DAYS[d]})`
                          : `Livre às ${h}:00 (${DAYS[d]})`
                      }
                    >
                      {filled && <span style={styles.individualDot} />}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legenda moderna e limpa sem emojis */}
      <div style={styles.legendContainer}>
        {mode === 'aggregate' ? (
          <>
            <div style={styles.legendGroup}>
              <LegendItem bg="#14532d" border="#166534" label="0 ocupados (Todos livres)" />
              <LegendItem bg="#166534" border="#22c55e33" label="Poucos ocupados (≤25%)" />
              <LegendItem bg="#854d0e" border="#eab30833" label="Parcial (25% - 50%)" />
              <LegendItem bg="#9a3412" border="#f9731633" label="Maioria ocupada (50% - 75%)" />
              <LegendItem bg="#7f1d1d" border="#ef444433" label="Crítico (≥75% ocupados)" />
            </div>
          </>
        ) : (
          <div style={styles.legendGroup}>
            <LegendItem bg="#1d4ed8" border="#3b82f6" label="Horário Ocupado (Aula / Compromisso)" />
            <LegendItem bg="rgba(255, 255, 255, 0.04)" border="rgba(255, 255, 255, 0.12)" label="Livre" />
            {editable && (
              <span style={styles.legendHint}>
                Clique nas células da grade para alternar entre livre e ocupado.
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function LegendItem({ bg, border, label }) {
  return (
    <div style={styles.legendItem}>
      <span
        style={{
          ...styles.legendIndicator,
          backgroundColor: bg,
          border: `1px solid ${border || 'transparent'}`,
        }}
      />
      <span style={styles.legendLabel}>{label}</span>
    </div>
  );
}

const styles = {
  container: {
    width: '100%',
    display: 'flex',
    flexDirection: 'column',
    gap: '12px',
  },
  tableWrapper: {
    width: '100%',
    overflowX: 'auto',
    WebkitOverflowScrolling: 'touch',
    borderRadius: '8px',
    border: '1px solid rgba(255, 255, 255, 0.08)',
    backgroundColor: '#111111',
  },
  table: {
    width: '100%',
    minWidth: '560px',
    borderCollapse: 'collapse',
    fontSize: '12px',
    userSelect: 'none',
  },
  thHour: {
    width: '64px',
    padding: '10px 8px',
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#888888',
    backgroundColor: '#161616',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    textAlign: 'center',
  },
  thDay: {
    padding: '10px 6px',
    fontSize: '11px',
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '0.05em',
    color: '#e5e5e5',
    backgroundColor: '#161616',
    borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
    borderLeft: '1px solid rgba(255, 255, 255, 0.05)',
    textAlign: 'center',
  },
  row: {
    borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
  },
  tdHour: {
    padding: '6px 8px',
    fontSize: '11px',
    fontWeight: 600,
    color: '#888888',
    backgroundColor: '#141414',
    borderRight: '1px solid rgba(255, 255, 255, 0.08)',
    textAlign: 'center',
    whiteSpace: 'nowrap',
  },
  tdCell: {
    height: '28px',
    minWidth: '50px',
    textAlign: 'center',
    verticalAlign: 'middle',
    borderLeft: '1px solid rgba(255, 255, 255, 0.04)',
    borderBottom: '1px solid rgba(255, 255, 255, 0.04)',
    transition: 'background-color 0.12s ease, transform 0.12s ease',
    padding: '2px',
  },
  aggBadge: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: '11px',
    fontWeight: 700,
    lineHeight: 1,
  },
  individualDot: {
    display: 'inline-block',
    width: '8px',
    height: '8px',
    borderRadius: '50%',
    backgroundColor: '#93c5fd',
    boxShadow: '0 0 6px rgba(147, 197, 253, 0.5)',
  },
  legendContainer: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: '12px',
    padding: '8px 4px',
  },
  legendGroup: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: '12px 18px',
  },
  legendItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
  },
  legendIndicator: {
    width: '12px',
    height: '12px',
    borderRadius: '3px',
    flexShrink: 0,
  },
  legendLabel: {
    fontSize: '12px',
    color: '#a3a3a3',
  },
  legendHint: {
    fontSize: '12px',
    color: '#3b82f6',
    fontWeight: 500,
  },
};
