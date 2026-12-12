import type { ReportMetadata } from '../types/report';

export function computeAutoPeriodLabel(items: { date: string }[]): string {
  if (!items || items.length === 0) {
    const now = new Date();
    const monthNames = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    const m = monthNames[now.getMonth()];
    const y = now.getFullYear();
    return `01 ${m} – ${new Date(y, now.getMonth() + 1, 0).getDate()} ${m} ${y}`;
  }

  const validDates = items
    .map((it) => it.date)
    .filter((d) => Boolean(d && /^\d{4}-\d{2}-\d{2}$/.test(d)))
    .sort();

  if (validDates.length === 0) {
    return '05 Desember – 09 Desember 2026';
  }

  const minDate = validDates[0];
  const maxDate = validDates[validDates.length - 1];

  const monthNamesShort = [
    'Des', 'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];

  const parseToParts = (iso: string) => {
    const [y, m, d] = iso.split('-');
    return {
      day: Number.parseInt(d, 10),
      monthIdx: Number.parseInt(m, 10),
      year: y,
    };
  };

  const pMin = parseToParts(minDate);
  const pMax = parseToParts(maxDate);

  const monthNamesId = [
    '', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];

  const minMonthStr = monthNamesId[pMin.monthIdx] || 'Desember';
  const maxMonthStr = monthNamesId[pMax.monthIdx] || 'Desember';

  const dayMinStr = String(pMin.day).padStart(2, '0');
  const dayMaxStr = String(pMax.day).padStart(2, '0');

  if (pMin.year === pMax.year && pMin.monthIdx === pMax.monthIdx) {
    if (dayMinStr === dayMaxStr) {
      return `${dayMinStr} ${minMonthStr} ${pMin.year}`;
    }
    return `${dayMinStr} – ${dayMaxStr} ${minMonthStr} ${pMin.year}`;
  }

  return `${dayMinStr} ${minMonthStr} ${pMin.year} – ${dayMaxStr} ${maxMonthStr} ${pMax.year}`;
}

/** Metadata as it should be displayed: in auto mode the label follows the transaction dates. */
export function withEffectivePeriod(metadata: ReportMetadata, items: { date: string }[]): ReportMetadata {
  if (metadata.periodMode !== 'auto') return metadata;
  const periodLabel = computeAutoPeriodLabel(items);
  return periodLabel === metadata.periodLabel ? metadata : { ...metadata, periodLabel };
}
