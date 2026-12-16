import ExcelJS from 'exceljs';
import { INDUSTRY_PROFILES } from '../data/industryProfiles.js';
import { classifyCatalogBuckets, computeEffectiveCost } from '../engine/unitEconomics.js';

export interface ShopContextLike {
  name: string;
  shop_type: string;
  monthly_overhead: number;
}

export interface CatalogItemLike {
  id: string;
  name: string;
  selling_price: number;
  direct_cost: number;
  spoilage_rate: number;
  baseline_daily_units: number;
}

export interface DailyLogLike {
  date: string;
  item_id: string;
  units_sold: number;
  units_wasted: number;
  cash_out_stock?: boolean;
  day_type?: string;
}

export interface BatchStockLike {
  item_id: string;
  units_on_hand: number;
}

export interface BuildWorkbookResult {
  workbook: ExcelJS.Workbook;
  filename: string;
  monthLabels: string[];
  monthSheetCount: number;
}

const INR_FORMAT = '₹#,##,##0';
const INR_DEC_FORMAT = '₹#,##,##0.0';
const PCT_FORMAT = '0.0%';

const THIN_WARM_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FFE7E2DA' } },
  left: { style: 'thin', color: { argb: 'FFE7E2DA' } },
  bottom: { style: 'thin', color: { argb: 'FFE7E2DA' } },
  right: { style: 'thin', color: { argb: 'FFE7E2DA' } },
};

const TOTAL_ROW_BORDER: Partial<ExcelJS.Borders> = {
  top: { style: 'thin', color: { argb: 'FF8B3A2B' } },
  left: { style: 'thin', color: { argb: 'FFE7E2DA' } },
  bottom: { style: 'double', color: { argb: 'FF8B3A2B' } },
  right: { style: 'thin', color: { argb: 'FFE7E2DA' } },
};

const RENEW_LABELS: Record<string, string> = {
  'Top Earners': 'Renew First',
  'Hidden Gems': 'Good to Renew',
  'Busy Traps': 'Fix Margin',
  'Dead Weight': 'Skip Renew',
};

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function sanitizeShopFilename(name: string): string {
  const cleaned = String(name || 'MyShop')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return cleaned || 'MyShop';
}

function formatMonthLabel(yearMonth: string): string {
  const [yStr, mStr] = yearMonth.split('-');
  const mIdx = Math.max(0, Math.min(11, (Number(mStr) || 1) - 1));
  return `${MONTH_NAMES[mIdx]} ${yStr}`;
}

function formatDateCell(isoDate: string): { display: string; weekday: string } {
  const parts = isoDate.split('-').map(Number);
  const d = new Date(Date.UTC(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1));
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mmm = MONTH_NAMES[d.getUTCMonth()];
  const yyyy = d.getUTCFullYear();
  return {
    display: `${dd}-${mmm}-${yyyy}`,
    weekday: DAY_NAMES[d.getUTCDay()],
  };
}

function formatDayType(raw?: string): string {
  const map: Record<string, string> = {
    weekday: 'Weekday',
    weekend: 'Weekend',
    festival: 'Festival',
    slow: 'Slow',
  };
  return map[String(raw || 'weekday').toLowerCase()] || 'Weekday';
}

function autoFitColumns(ws: ExcelJS.Worksheet, minWidth = 11, maxWidth = 34): void {
  ws.columns.forEach((col) => {
    if (!col || typeof col.eachCell !== 'function') return;
    let longest = minWidth;
    col.eachCell({ includeEmpty: false }, (cell) => {
      if (cell.row === 1 || cell.row === 2) return;
      const val = cell.value;
      let len = 0;
      if (typeof val === 'string') {
        len = val.length;
      } else if (typeof val === 'number') {
        len = `₹${Math.round(val).toLocaleString('en-IN')}`.length + 1;
      } else if (val && typeof val === 'object' && 'result' in val && val.result !== undefined) {
        const res = val.result;
        len = typeof res === 'number' ? `₹${Math.round(res).toLocaleString('en-IN')}`.length + 2 : String(res).length;
      }
      if (len + 3 > longest) longest = len + 3;
    });
    col.width = Math.min(maxWidth, longest);
  });
}

export function buildShopWorkbook({
  shopContext,
  catalog,
  dailyLogs = [],
  batchStock = [],
}: {
  shopContext: ShopContextLike;
  catalog: CatalogItemLike[];
  dailyLogs: DailyLogLike[];
  batchStock?: BatchStockLike[];
}): BuildWorkbookResult {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'DukaanSim';
  workbook.created = new Date();

  const profile = (INDUSTRY_PROFILES as Record<string, { label: string }>)[shopContext.shop_type] || INDUSTRY_PROFILES.kirana;
  const catalogById = new Map(catalog.map((c) => [c.id, c]));
  const { itemsWithBuckets } = classifyCatalogBuckets(catalog);
  const bucketById = new Map(itemsWithBuckets.map((i) => [i.id, i.bucket]));

  const dailyBillsShare = Math.round(Math.max(0, Number(shopContext.monthly_overhead) || 0) / 30);
  const exportedDateStr = new Intl.DateTimeFormat('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  // Group daily logs by YYYY-MM sorted newest month first
  const logsByMonth = new Map<string, DailyLogLike[]>();
  dailyLogs.forEach((log) => {
    const ym = String(log.date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(ym)) return;
    const list = logsByMonth.get(ym) || [];
    list.push(log);
    logsByMonth.set(ym, list);
  });

  if (logsByMonth.size === 0) {
    const nowYm = new Date().toISOString().slice(0, 7);
    logsByMonth.set(nowYm, []);
  }

  const sortedMonths = Array.from(logsByMonth.keys()).sort((a, b) => b.localeCompare(a));
  const monthLabels: string[] = [];

  for (const ym of sortedMonths) {
    const monthLabel = formatMonthLabel(ym);
    monthLabels.push(monthLabel);
    const ws = workbook.addWorksheet(monthLabel);
    ws.views = [{ state: 'frozen', ySplit: 7 }];

    const monthLogs = logsByMonth.get(ym) || [];

    // Aggregate logs by date (chronological order within month)
    interface DayAgg {
      date: string;
      dayType: string;
      unitsSold: number;
      sales: number;
      stockCost: number;
      spoiledUnits: number;
      spoilageCost: number;
      bills: number;
      topItemName: string;
      topItemProfit: number;
      stockouts: Set<string>;
      itemProfits: Map<string, number>;
    }

    const dayMap = new Map<string, DayAgg>();
    const itemMonthMap = new Map<
      string,
      {
        itemId: string;
        name: string;
        bucket: string;
        unitsSold: number;
        sales: number;
        stockCost: number;
        spoiledUnits: number;
        spoilageCost: number;
      }
    >();

    monthLogs.forEach((log) => {
      const item = catalogById.get(log.item_id);
      if (!item) return;

      const unitsSold = Math.max(0, Number(log.units_sold) || 0);
      const spoiledUnits = Math.max(0, Number(log.units_wasted) || 0);
      const sales = unitsSold * item.selling_price;
      const stockCost = unitsSold * item.direct_cost;
      const effCost = computeEffectiveCost(item.direct_cost, item.spoilage_rate);
      const spoilageCost = spoiledUnits > 0 ? spoiledUnits * item.direct_cost : unitsSold * (effCost - item.direct_cost);
      const itemProfit = sales - stockCost - spoilageCost;

      const day = dayMap.get(log.date) || {
        date: log.date,
        dayType: formatDayType(log.day_type),
        unitsSold: 0,
        sales: 0,
        stockCost: 0,
        spoiledUnits: 0,
        spoilageCost: 0,
        bills: dailyBillsShare,
        topItemName: item.name,
        topItemProfit: -Infinity,
        stockouts: new Set<string>(),
        itemProfits: new Map<string, number>(),
      };

      day.unitsSold += unitsSold;
      day.sales += sales;
      day.stockCost += stockCost;
      day.spoiledUnits += spoiledUnits;
      day.spoilageCost += spoilageCost;
      if (log.cash_out_stock) day.stockouts.add(item.name);

      const prevDayItemProfit = (day.itemProfits.get(item.name) || 0) + itemProfit;
      day.itemProfits.set(item.name, prevDayItemProfit);
      if (prevDayItemProfit > day.topItemProfit) {
        day.topItemProfit = prevDayItemProfit;
        day.topItemName = item.name;
      }

      dayMap.set(log.date, day);

      // Section B aggregation
      const im = itemMonthMap.get(item.id) || {
        itemId: item.id,
        name: item.name,
        bucket: bucketById.get(item.id) || 'Core',
        unitsSold: 0,
        sales: 0,
        stockCost: 0,
        spoiledUnits: 0,
        spoilageCost: 0,
      };
      im.unitsSold += unitsSold;
      im.sales += sales;
      im.stockCost += stockCost;
      im.spoiledUnits += spoiledUnits;
      im.spoilageCost += spoilageCost;
      itemMonthMap.set(item.id, im);
    });

    const days = Array.from(dayMap.values()).sort((a, b) => a.date.localeCompare(b.date));

    // Row 1: Bold Brick-Brown Banner
    ws.mergeCells('A1:M1');
    const titleCell = ws.getCell('A1');
    titleCell.value = `DukaanSim Monthly Shop Ledger — ${shopContext.name} (${monthLabel})`;
    titleCell.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
    titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B3A2B' } };
    titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(1).height = 30;

    // Row 2: Subtitle Metadata
    ws.mergeCells('A2:M2');
    const subCell = ws.getCell('A2');
    subCell.value = `Category: ${profile.label} | Exported on: ${exportedDateStr} | Logged Days: ${days.length}`;
    subCell.font = { size: 10, color: { argb: 'FF57534E' } };
    subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(2).height = 20;

    // Daily Ledger Rows Start at Row 7 Header -> Data Rows 8..dataEnd
    const headerRowIdx = 7;
    const dataStart = 8;
    const hasDays = days.length > 0;
    const dataEnd = hasDays ? dataStart + days.length - 1 : dataStart;
    const totalRow = dataEnd + 1;
    const avgRow = totalRow + 1;

    // Compute cached totals & best/slowest day strings
    let totalSales = 0;
    let totalStockCost = 0;
    let totalSpoilageCost = 0;
    let totalBills = 0;
    let bestDayLabel = '—';
    let bestDayProfit = -Infinity;
    let slowestDayLabel = '—';
    let slowestDayProfit = Infinity;

    days.forEach((d) => {
      const net = d.sales - d.stockCost - d.spoilageCost - d.bills;
      totalSales += d.sales;
      totalStockCost += d.stockCost;
      totalSpoilageCost += d.spoilageCost;
      totalBills += d.bills;
      const dateDisp = formatDateCell(d.date).display;
      if (net > bestDayProfit) {
        bestDayProfit = net;
        bestDayLabel = dateDisp;
      }
      if (net < slowestDayProfit) {
        slowestDayProfit = net;
        slowestDayLabel = dateDisp;
      }
    });
    const totalNetProfit = totalSales - totalStockCost - totalSpoilageCost - totalBills;
    const totalProfitPct = totalSales > 0 ? totalNetProfit / totalSales : 0;

    // Rows 4-5: Summary KPI Strip (#FFF7ED warm cream shading)
    const kpiHeaders = [
      'Total Sales (Money In)',
      'Total Stock Cost',
      'Total Spoilage Cost',
      'Total Shop Bills',
      'Net Take-Home Profit',
      'Profit %',
      'Best Profit Day',
      'Slowest Day',
    ];
    for (let c = 1; c <= 13; c += 1) {
      const lblCell = ws.getCell(4, c);
      const valCell = ws.getCell(5, c);
      lblCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };
      valCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };
      lblCell.border = THIN_WARM_BORDER;
      valCell.border = THIN_WARM_BORDER;
      if (c <= kpiHeaders.length) {
        lblCell.value = kpiHeaders[c - 1];
        lblCell.font = { bold: true, size: 9, color: { argb: 'FF57534E' } };
        lblCell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
    }
    ws.getRow(4).height = 20;
    ws.getRow(5).height = 24;

    ws.getCell('A5').value = { formula: `E${totalRow}`, result: Math.round(totalSales) };
    ws.getCell('A5').numFmt = INR_FORMAT;
    ws.getCell('B5').value = { formula: `F${totalRow}`, result: Math.round(totalStockCost) };
    ws.getCell('B5').numFmt = INR_FORMAT;
    ws.getCell('C5').value = { formula: `H${totalRow}`, result: Math.round(totalSpoilageCost) };
    ws.getCell('C5').numFmt = INR_FORMAT;
    ws.getCell('D5').value = { formula: `I${totalRow}`, result: Math.round(totalBills) };
    ws.getCell('D5').numFmt = INR_FORMAT;

    ws.getCell('E5').value = { formula: `J${totalRow}`, result: Math.round(totalNetProfit) };
    ws.getCell('E5').numFmt = INR_FORMAT;
    ws.getCell('E5').font = {
      bold: true,
      size: 12,
      color: { argb: totalNetProfit >= 0 ? 'FF059669' : 'FFDC2626' },
    };

    ws.getCell('F5').value = { formula: `K${totalRow}`, result: totalProfitPct };
    ws.getCell('F5').numFmt = PCT_FORMAT;
    ws.getCell('F5').font = { bold: true, size: 11, color: { argb: 'FF1C1917' } };

    ws.getCell('G5').value = hasDays
      ? { formula: `INDEX(A${dataStart}:A${dataEnd},MATCH(MAX(J${dataStart}:J${dataEnd}),J${dataStart}:J${dataEnd},0))`, result: bestDayLabel }
      : '—';
    ws.getCell('H5').value = hasDays
      ? { formula: `INDEX(A${dataStart}:A${dataEnd},MATCH(MIN(J${dataStart}:J${dataEnd}),J${dataStart}:J${dataEnd},0))`, result: slowestDayLabel }
      : '—';

    ['A5', 'B5', 'C5', 'D5', 'G5', 'H5'].forEach((addr) => {
      const cell = ws.getCell(addr);
      cell.font = { bold: true, size: 11, color: { argb: 'FF1C1917' } };
    });

    // Section A Table Header (Row 7)
    const sectionAHeaders = [
      'Date',
      'Day',
      'Day Type',
      'Units Sold',
      'Sales (Money In)',
      'Stock Cost',
      'Spoiled Units',
      'Spoilage Cost',
      'Shop Bills (Daily Share)',
      'Take-Home Profit',
      'Profit %',
      'Top Earning Item',
      'Stockout Note',
    ];
    const headerRow = ws.getRow(headerRowIdx);
    headerRow.height = 24;
    sectionAHeaders.forEach((title, idx) => {
      const cell = headerRow.getCell(idx + 1);
      cell.value = title;
      cell.font = { bold: true, size: 10, color: { argb: 'FF1C1917' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDECE4' } };
      cell.border = THIN_WARM_BORDER;
      cell.alignment = { vertical: 'middle', horizontal: idx >= 3 && idx <= 10 ? 'right' : 'left' };
    });

    // Populate daily rows (or a clean empty row if no logs exist)
    if (!hasDays) {
      const r = ws.getRow(dataStart);
      r.getCell(1).value = 'No entries';
      r.getCell(4).value = 0;
      r.getCell(5).value = 0;
      r.getCell(6).value = 0;
      r.getCell(7).value = 0;
      r.getCell(8).value = 0;
      r.getCell(9).value = 0;
      r.getCell(10).value = { formula: `E${dataStart}-F${dataStart}-H${dataStart}-I${dataStart}`, result: 0 };
      r.getCell(11).value = { formula: `IF(E${dataStart}>0,J${dataStart}/E${dataStart},0)`, result: 0 };
      r.getCell(13).value = 'None';
    } else {
      days.forEach((day, idx) => {
        const rIdx = dataStart + idx;
        const row = ws.getRow(rIdx);
        const { display, weekday } = formatDateCell(day.date);
        const net = day.sales - day.stockCost - day.spoilageCost - day.bills;
        const pct = day.sales > 0 ? net / day.sales : 0;
        const stockoutText =
          day.stockouts.size > 0 ? `Stock ran out: ${Array.from(day.stockouts).join(', ')}` : 'None';

        row.getCell(1).value = display;
        row.getCell(2).value = weekday;
        row.getCell(3).value = day.dayType;
        row.getCell(4).value = Math.round(day.unitsSold);
        row.getCell(5).value = Math.round(day.sales);
        row.getCell(6).value = Math.round(day.stockCost);
        row.getCell(7).value = Math.round(day.spoiledUnits);
        row.getCell(8).value = Math.round(day.spoilageCost);
        row.getCell(9).value = Math.round(day.bills);
        row.getCell(10).value = { formula: `E${rIdx}-F${rIdx}-H${rIdx}-I${rIdx}`, result: Math.round(net) };
        row.getCell(11).value = { formula: `IF(E${rIdx}>0,J${rIdx}/E${rIdx},0)`, result: pct };
        row.getCell(12).value = day.topItemName;
        row.getCell(13).value = stockoutText;

        [5, 6, 8, 9, 10].forEach((cIdx) => {
          row.getCell(cIdx).numFmt = INR_FORMAT;
        });
        row.getCell(11).numFmt = PCT_FORMAT;
        row.getCell(10).font = {
          bold: true,
          color: { argb: net >= 0 ? 'FF059669' : 'FFDC2626' },
        };

        for (let c = 1; c <= 13; c += 1) {
          row.getCell(c).border = THIN_WARM_BORDER;
        }
      });
    }

    // MONTHLY TOTAL Row
    const totRow = ws.getRow(totalRow);
    totRow.height = 22;
    totRow.getCell(1).value = 'MONTHLY TOTAL';
    [4, 5, 6, 7, 8, 9, 10].forEach((cIdx) => {
      const colLetter = String.fromCharCode(64 + cIdx);
      const fallbackVal =
        cIdx === 4
          ? days.reduce((s, d) => s + d.unitsSold, 0)
          : cIdx === 5
            ? totalSales
            : cIdx === 6
              ? totalStockCost
              : cIdx === 7
                ? days.reduce((s, d) => s + d.spoiledUnits, 0)
                : cIdx === 8
                  ? totalSpoilageCost
                  : cIdx === 9
                    ? totalBills
                    : totalNetProfit;
      totRow.getCell(cIdx).value = {
        formula: `SUM(${colLetter}${dataStart}:${colLetter}${dataEnd})`,
        result: Math.round(fallbackVal),
      };
    });
    totRow.getCell(11).value = {
      formula: `IF(E${totalRow}>0,J${totalRow}/E${totalRow},0)`,
      result: totalProfitPct,
    };
    [5, 6, 8, 9, 10].forEach((cIdx) => {
      totRow.getCell(cIdx).numFmt = INR_FORMAT;
    });
    totRow.getCell(11).numFmt = PCT_FORMAT;
    for (let c = 1; c <= 13; c += 1) {
      const cell = totRow.getCell(c);
      cell.font = {
        bold: true,
        color: { argb: c === 10 ? (totalNetProfit >= 0 ? 'FF059669' : 'FFDC2626') : 'FF1C1917' },
      };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };
      cell.border = TOTAL_ROW_BORDER;
    }

    // DAILY AVERAGE Row
    const avgRowObj = ws.getRow(avgRow);
    avgRowObj.height = 20;
    avgRowObj.getCell(1).value = 'DAILY AVERAGE';
    const dayDiv = Math.max(1, days.length);
    [4, 5, 6, 7, 8, 9, 10].forEach((cIdx) => {
      const colLetter = String.fromCharCode(64 + cIdx);
      const fallbackAvg =
        cIdx === 4
          ? days.reduce((s, d) => s + d.unitsSold, 0) / dayDiv
          : cIdx === 5
            ? totalSales / dayDiv
            : cIdx === 6
              ? totalStockCost / dayDiv
              : cIdx === 7
                ? days.reduce((s, d) => s + d.spoiledUnits, 0) / dayDiv
                : cIdx === 8
                  ? totalSpoilageCost / dayDiv
                  : cIdx === 9
                    ? totalBills / dayDiv
                    : totalNetProfit / dayDiv;
      avgRowObj.getCell(cIdx).value = {
        formula: `AVERAGE(${colLetter}${dataStart}:${colLetter}${dataEnd})`,
        result: Math.round(fallbackAvg),
      };
    });
    avgRowObj.getCell(11).value = {
      formula: `IF(E${avgRow}>0,J${avgRow}/E${avgRow},0)`,
      result: totalProfitPct,
    };
    [5, 6, 8, 9, 10].forEach((cIdx) => {
      avgRowObj.getCell(cIdx).numFmt = INR_FORMAT;
    });
    avgRowObj.getCell(11).numFmt = PCT_FORMAT;
    for (let c = 1; c <= 13; c += 1) {
      const cell = avgRowObj.getCell(c);
      cell.font = { italic: true, color: { argb: 'FF57534E' } };
      cell.border = THIN_WARM_BORDER;
    }

    // Section B: Item-Wise Performance for This Month (3 rows below daily table)
    const sectionBTitleRow = avgRow + 3;
    ws.mergeCells(`A${sectionBTitleRow}:I${sectionBTitleRow}`);
    const secBCell = ws.getCell(`A${sectionBTitleRow}`);
    secBCell.value = `Section B: Item-Wise Performance — ${monthLabel}`;
    secBCell.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
    secBCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B3A2B' } };
    secBCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    ws.getRow(sectionBTitleRow).height = 24;

    const secBHeaderIdx = sectionBTitleRow + 1;
    const secBHeaders = [
      'Item Name',
      'Bucket',
      'Units Sold',
      'Sales (Money In)',
      'Stock Cost',
      'Spoiled Units',
      'Spoilage Cost',
      'Item Profit',
      'Profit %',
    ];
    const secBHeaderRow = ws.getRow(secBHeaderIdx);
    secBHeaderRow.height = 22;
    secBHeaders.forEach((title, idx) => {
      const cell = secBHeaderRow.getCell(idx + 1);
      cell.value = title;
      cell.font = { bold: true, size: 10, color: { argb: 'FF1C1917' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFF7ED' } };
      cell.border = THIN_WARM_BORDER;
    });

    const itemRows = Array.from(itemMonthMap.values()).sort(
      (a, b) => b.sales - b.stockCost - b.spoilageCost - (a.sales - a.stockCost - a.spoilageCost)
    );
    const secBStart = secBHeaderIdx + 1;

    itemRows.forEach((im, idx) => {
      const rIdx = secBStart + idx;
      const row = ws.getRow(rIdx);
      const profit = im.sales - im.stockCost - im.spoilageCost;
      const pct = im.sales > 0 ? profit / im.sales : 0;

      row.getCell(1).value = im.name;
      row.getCell(2).value = im.bucket;
      row.getCell(3).value = Math.round(im.unitsSold);
      row.getCell(4).value = Math.round(im.sales);
      row.getCell(5).value = Math.round(im.stockCost);
      row.getCell(6).value = Math.round(im.spoiledUnits);
      row.getCell(7).value = Math.round(im.spoilageCost);
      row.getCell(8).value = { formula: `D${rIdx}-E${rIdx}-G${rIdx}`, result: Math.round(profit) };
      row.getCell(9).value = { formula: `IF(D${rIdx}>0,H${rIdx}/D${rIdx},0)`, result: pct };

      [4, 5, 7, 8].forEach((cIdx) => {
        row.getCell(cIdx).numFmt = INR_FORMAT;
      });
      row.getCell(9).numFmt = PCT_FORMAT;
      row.getCell(8).font = { bold: true, color: { argb: profit >= 0 ? 'FF059669' : 'FFDC2626' } };
      for (let c = 1; c <= 9; c += 1) {
        row.getCell(c).border = THIN_WARM_BORDER;
      }
    });

    autoFitColumns(ws);
  }

  // Final Sheet: Product Audit
  const auditWs = workbook.addWorksheet('Product Audit');
  auditWs.views = [{ state: 'frozen', ySplit: 4 }];

  auditWs.mergeCells('A1:I1');
  const auditTitle = auditWs.getCell('A1');
  auditTitle.value = `DukaanSim Product Audit — ${shopContext.name}`;
  auditTitle.font = { bold: true, size: 14, color: { argb: 'FFFFFFFF' } };
  auditTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF8B3A2B' } };
  auditTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  auditWs.getRow(1).height = 30;

  auditWs.mergeCells('A2:I2');
  auditWs.getCell('A2').value = `Category: ${profile.label} | Exported on: ${exportedDateStr} | Total Items: ${itemsWithBuckets.length}`;
  auditWs.getCell('A2').font = { size: 10, color: { argb: 'FF57534E' } };
  auditWs.getRow(2).height = 20;

  const stockByItem = new Map<string, number>();
  batchStock.forEach((b) => {
    stockByItem.set(b.item_id, (stockByItem.get(b.item_id) || 0) + (Number(b.units_on_hand) || 0));
  });

  const auditHeaders = [
    'Product',
    'Bucket',
    'Renew Note',
    'Selling Price',
    'True Price (After Waste)',
    'Profit / Unit',
    'Margin %',
    'Usual Daily Sales',
    'Stock Left',
  ];
  const auditHeaderRow = auditWs.getRow(4);
  auditHeaderRow.height = 24;
  auditHeaders.forEach((h, idx) => {
    const cell = auditHeaderRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { bold: true, size: 10, color: { argb: 'FF1C1917' } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFDECE4' } };
    cell.border = THIN_WARM_BORDER;
  });

  itemsWithBuckets.forEach((item, idx) => {
    const rIdx = 5 + idx;
    const row = auditWs.getRow(rIdx);
    const stockLeft =
      stockByItem.get(item.id) ?? Math.max(5, Math.round((Number(item.baseline_daily_units) || 1) * 3));
    const margin = item.selling_price - item.economics.effectiveCost;
    const pct = item.selling_price > 0 ? margin / item.selling_price : 0;

    row.getCell(1).value = item.name;
    row.getCell(2).value = item.bucket;
    row.getCell(3).value = RENEW_LABELS[item.bucket] || 'Review';
    row.getCell(4).value = Number(item.selling_price);
    row.getCell(5).value = Number(item.economics.effectiveCost.toFixed(1));
    row.getCell(6).value = { formula: `D${rIdx}-E${rIdx}`, result: Number(margin.toFixed(1)) };
    row.getCell(7).value = { formula: `IF(D${rIdx}>0,F${rIdx}/D${rIdx},0)`, result: pct };
    row.getCell(8).value = Number(item.baseline_daily_units);
    row.getCell(9).value = stockLeft;

    row.getCell(4).numFmt = INR_DEC_FORMAT;
    row.getCell(5).numFmt = INR_DEC_FORMAT;
    row.getCell(6).numFmt = INR_DEC_FORMAT;
    row.getCell(7).numFmt = PCT_FORMAT;
    row.getCell(6).font = { bold: true, color: { argb: margin >= 0 ? 'FF059669' : 'FFDC2626' } };

    for (let c = 1; c <= 9; c += 1) {
      row.getCell(c).border = THIN_WARM_BORDER;
    }
  });

  autoFitColumns(auditWs);

  const sanitizedShopName = sanitizeShopFilename(shopContext.name);
  return {
    workbook,
    filename: `DukaanSim_${sanitizedShopName}_Ledger.xlsx`,
    monthLabels,
    monthSheetCount: monthLabels.length,
  };
}

export async function exportShopExcel(params: {
  shopContext: ShopContextLike;
  catalog: CatalogItemLike[];
  dailyLogs: DailyLogLike[];
  batchStock?: BatchStockLike[];
}): Promise<{ filename: string; monthSheetCount: number; monthLabels: string[] }> {
  const { workbook, filename, monthLabels, monthSheetCount } = buildShopWorkbook(params);
  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  return { filename, monthSheetCount, monthLabels };
}
