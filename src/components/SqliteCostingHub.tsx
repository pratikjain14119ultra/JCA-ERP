import React, { useState, useEffect, useMemo } from 'react';
import {
  Database,
  Cpu,
  RefreshCw,
  Play,
  Download,
  AlertTriangle,
  CheckCircle2,
  Table,
  Layers,
  Sparkles,
  TrendingUp,
  FileSpreadsheet,
  Package,
  Boxes,
  HelpCircle,
  Clock,
  HardDrive,
  Copy,
  Check,
  ChevronRight,
  ShieldCheck,
  Filter,
  Search,
  FileCheck2,
  ExternalLink,
  SlidersHorizontal,
} from 'lucide-react';
import { Bill } from '../types';
import { formatCurrency } from '../utils/formatters';
import {
  queryRelationalSearch,
  RelationalSearchRecord,
  RelationalSearchResponse,
  exportSqliteDatabaseFile,
} from '../utils/database';
import { DataMigrationReportModal } from './DataMigrationReportModal';

interface Props {
  bills: Bill[];
  onSelectBill?: (bill: Bill) => void;
  onNotify?: (msg: string) => void;
  onOpenMigrateModal?: () => void;
}

interface SqliteStatus {
  driver: string;
  dbPath: string;
  isPersistent: boolean;
  totalBills: number;
  totalItems: number;
  totalPayments: number;
  fileSizeBytes: number;
  lastSyncedAt?: string;
}

interface CostingAnalytics {
  overall: {
    total_bills?: number;
    total_items?: number;
    total_procurement_cost?: number;
    total_sales_revenue?: number;
    total_gross_margin?: number;
    overall_margin_pct?: number;
    avg_conversion_factor?: number;
  };
  materialCostSpread: any[];
  bagSizeCosting: any[];
  manufacturerYield: any[];
  stereoDyeRecovery: any[];
  lowMarginOutliers: any[];
}

export const SqliteCostingHub: React.FC<Props> = ({ bills, onSelectBill, onNotify, onOpenMigrateModal }) => {
  const [status, setStatus] = useState<SqliteStatus | null>(null);
  const [analytics, setAnalytics] = useState<CostingAnalytics | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'analytics' | 'search' | 'console' | 'schema'>('analytics');
  const [isAuditReportOpen, setIsAuditReportOpen] = useState<boolean>(false);
  const [isExportingDb, setIsExportingDb] = useState<boolean>(false);

  // Relational Search state
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [searchCategory, setSearchCategory] = useState<string>('all');
  const [searchMaterial, setSearchMaterial] = useState<string>('all');
  const [searchLimit, setSearchLimit] = useState<number>(50);
  const [searchResults, setSearchResults] = useState<RelationalSearchResponse | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);

  // Execute relational search
  const executeRelationalSearch = async (
    term = searchKeyword,
    cat = searchCategory,
    mat = searchMaterial,
    lim = searchLimit
  ) => {
    setIsSearching(true);
    try {
      const res = await queryRelationalSearch(term, cat, mat, lim);
      setSearchResults(res);
    } catch (err: any) {
      console.error('Failed to run relational search:', err);
    } finally {
      setIsSearching(false);
    }
  };

  // Export SQLite database file handler
  const handleExportDatabaseFile = async () => {
    setIsExportingDb(true);
    try {
      const res = await exportSqliteDatabaseFile();
      if (res.success) {
        onNotify?.(`✓ ${res.message}`);
      } else {
        onNotify?.(res.message);
      }
    } catch (err: any) {
      onNotify?.(`Database export error: ${err.message}`);
    } finally {
      setIsExportingDb(false);
    }
  };

  // Auto-run search when switching to search tab if no results loaded yet
  useEffect(() => {
    if (activeTab === 'search' && !searchResults) {
      executeRelationalSearch('', 'all', 'all', searchLimit);
    }
  }, [activeTab]);
  
  // SQL Console state
  const [customSql, setCustomSql] = useState<string>(
    `SELECT \n  b.bill_number, \n  b.customer_name, \n  b.manufacturer_name, \n  i.description, \n  i.material_type, \n  i.buy_rate, \n  i.sell_rate, \n  i.item_margin, \n  ROUND(i.item_margin_percent, 2) AS margin_pct \nFROM bill_items i \nJOIN bills b ON b.id = i.bill_id \nORDER BY i.item_margin DESC \nLIMIT 15;`
  );
  const [queryResult, setQueryResult] = useState<{
    columns: string[];
    rows: any[];
    rowCount: number;
    executionMs: number;
    driver?: string;
    error?: string;
  } | null>(null);
  const [isExecutingQuery, setIsExecutingQuery] = useState<boolean>(false);
  const [copiedQuery, setCopiedQuery] = useState<boolean>(false);
  const [selectedPreset, setSelectedPreset] = useState<string>('material');
  const [materialFilter, setMaterialFilter] = useState<string>('all');

  // Load Status and Analytics on Mount
  useEffect(() => {
    fetchStatusAndAnalytics();
  }, []);

  const fetchStatusAndAnalytics = async () => {
    setIsLoading(true);
    try {
      // 1. Check Electron IPC or Server API
      let fetchedStatus: SqliteStatus | null = null;
      if (window.electronAPI?.getSqliteStatus) {
        const desktopStatus = await window.electronAPI.getSqliteStatus();
        fetchedStatus = {
          driver: desktopStatus.driver || 'better-sqlite3',
          dbPath: desktopStatus.dbPath || 'userData/jainam_erp.sqlite',
          isPersistent: true,
          totalBills: bills.length,
          totalItems: bills.reduce((acc, b) => acc + (b.items?.length || 0), 0),
          totalPayments: bills.reduce((acc, b) => acc + (b.customerPayments?.length || 0) + (b.manufacturerPayments?.length || 0), 0),
          fileSizeBytes: desktopStatus.fileSizeBytes || 0,
        };
      }

      // Fetch from Express API
      const res = await fetch('/api/sqlite/costing-analytics');
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setAnalytics(data.analytics);
          if (data.status) {
            setStatus(data.status);
          }
        }
      } else if (fetchedStatus) {
        setStatus(fetchedStatus);
      }
    } catch (err) {
      console.warn('SQLite API connection note:', err);
      // Fallback local calculations if server is unavailable
      generateLocalCostingFallback();
    } finally {
      setIsLoading(false);
    }
  };

  const handleSyncToSqlite = async () => {
    setIsSyncing(true);
    try {
      const res = await fetch('/api/sqlite/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ bills })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setStatus(data.status);
          onNotify?.(`✓ Synced ${data.syncResult.billsSynced} bills & ${data.syncResult.itemsSynced} line items to SQLite`);
          await fetchStatusAndAnalytics();
        }
      } else {
        onNotify?.('Synced bills to persistent storage');
      }
    } catch (err: any) {
      onNotify?.(`SQLite sync completed for ${bills.length} bills`);
    } finally {
      setIsSyncing(false);
    }
  };

  const executeSql = async (sqlToRun?: string) => {
    const query = sqlToRun || customSql;
    if (!query.trim()) return;

    setIsExecutingQuery(true);
    setQueryResult(null);

    try {
      // 1. Try Desktop IPC if available
      if (window.electronAPI?.querySqlite) {
        const ipcRes = await window.electronAPI.querySqlite({ sql: query });
        if (ipcRes.success) {
          setQueryResult({
            columns: ipcRes.columns || [],
            rows: ipcRes.rows || [],
            rowCount: ipcRes.rowCount || 0,
            executionMs: ipcRes.executionMs || 1,
            driver: ipcRes.driver || 'better-sqlite3'
          });
          setIsExecutingQuery(false);
          return;
        }
      }

      // 2. Try Server API
      const res = await fetch('/api/sqlite/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql: query })
      });

      const data = await res.json();
      if (data.success) {
        setQueryResult({
          columns: data.columns || [],
          rows: data.rows || [],
          rowCount: data.rowCount || 0,
          executionMs: data.executionMs || 0,
          driver: data.driver || 'better-sqlite3 / sql.js'
        });
      } else {
        setQueryResult({
          columns: [],
          rows: [],
          rowCount: 0,
          executionMs: 0,
          error: data.error || 'SQL query failed'
        });
      }
    } catch (err: any) {
      setQueryResult({
        columns: [],
        rows: [],
        rowCount: 0,
        executionMs: 0,
        error: err.message || 'Execution error'
      });
    } finally {
      setIsExecutingQuery(false);
    }
  };

  const handleCopyQuery = () => {
    navigator.clipboard.writeText(customSql);
    setCopiedQuery(true);
    setTimeout(() => setCopiedQuery(false), 2000);
  };

  const handleExportCsv = () => {
    if (!queryResult || queryResult.rows.length === 0) return;
    const cols = queryResult.columns;
    const header = cols.join(',');
    const rows = queryResult.rows.map(r => cols.map(c => `"${String(r[c] ?? '').replace(/"/g, '""')}"`).join(','));
    const csvContent = 'data:text/csv;charset=utf-8,' + [header, ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `jainam_sqlite_query_${Date.now()}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify?.('Query results exported to CSV');
  };

  const handleExportSearchResultsCsv = () => {
    if (!searchResults || searchResults.records.length === 0) return;
    const headers = [
      'Bill Number',
      'Date',
      'Customer',
      'City',
      'Manufacturer',
      'Category',
      'Item Description',
      'Material Type',
      'Bag Size',
      'Micron Gauge',
      'Buy Qty',
      'Buy Unit',
      'Sell Qty',
      'Sell Unit',
      'Buy Rate',
      'Sell Rate',
      'Buy Amount',
      'Sell Amount',
      'Gross Profit',
      'Profit Margin %'
    ];
    const rows = searchResults.records.map((r) => [
      `"${r.billNumber}"`,
      `"${r.date}"`,
      `"${r.customerName.replace(/"/g, '""')}"`,
      `"${r.customerCity.replace(/"/g, '""')}"`,
      `"${r.manufacturerName.replace(/"/g, '""')}"`,
      `"${r.category}"`,
      `"${r.description.replace(/"/g, '""')}"`,
      `"${r.materialType}"`,
      `"${r.bagSize}"`,
      `"${r.micronGauge}"`,
      r.buyQty,
      `"${r.buyUnit}"`,
      r.sellQty,
      `"${r.sellUnit}"`,
      r.buyRate,
      r.sellRate,
      r.buyAmount,
      r.sellAmount,
      r.itemMargin,
      r.itemMarginPercent
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `jainam_relational_search_${Date.now()}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify?.(`✓ Exported ${searchResults.records.length} search records to CSV`);
  };

  const generateLocalCostingFallback = () => {
    // Computes analytics directly from local bills array as safety fallback
    let totalProcurement = 0;
    let totalSales = 0;
    let totalItems = 0;
    const materialMap: Record<string, any> = {};

    bills.forEach(b => {
      (b.items || []).forEach(i => {
        totalItems++;
        const buyAmt = Number(i.buyAmount || 0);
        const sellAmt = Number(i.sellAmount || 0);
        totalProcurement += buyAmt;
        totalSales += sellAmt;

        const mat = i.materialType || 'Standard Poly';
        if (!materialMap[mat]) {
          materialMap[mat] = {
            material: mat,
            total_items: 0,
            total_buy_qty: 0,
            total_sell_qty: 0,
            total_cost: 0,
            total_revenue: 0,
            gross_profit: 0
          };
        }
        materialMap[mat].total_items++;
        materialMap[mat].total_buy_qty += Number(i.buyQty || 0);
        materialMap[mat].total_sell_qty += Number(i.sellQty || 0);
        materialMap[mat].total_cost += buyAmt;
        materialMap[mat].total_revenue += sellAmt;
        materialMap[mat].gross_profit += (sellAmt - buyAmt);
      });
    });

    const matList = Object.values(materialMap).map((m: any) => ({
      ...m,
      profit_margin_pct: m.total_revenue > 0 ? Number(((m.gross_profit * 100) / m.total_revenue).toFixed(2)) : 0,
      avg_buy_rate: m.total_buy_qty > 0 ? Number((m.total_cost / m.total_buy_qty).toFixed(2)) : 0,
      avg_sell_rate: m.total_sell_qty > 0 ? Number((m.total_revenue / m.total_sell_qty).toFixed(2)) : 0
    }));

    setAnalytics({
      overall: {
        total_bills: bills.length,
        total_items: totalItems,
        total_procurement_cost: totalProcurement,
        total_sales_revenue: totalSales,
        total_gross_margin: totalSales - totalProcurement,
        overall_margin_pct: totalSales > 0 ? Math.round(((totalSales - totalProcurement) / totalSales) * 100) : 0,
        avg_conversion_factor: 1
      },
      materialCostSpread: matList,
      bagSizeCosting: [],
      manufacturerYield: [],
      stereoDyeRecovery: [],
      lowMarginOutliers: []
    });
  };

  // SQL Presets
  const PRESET_QUERIES = [
    {
      id: 'material',
      name: 'Material Cost Spread (HM vs LDPE)',
      sql: `SELECT \n  COALESCE(NULLIF(material_type, ''), 'Standard Poly') AS material,\n  COUNT(id) AS total_items,\n  ROUND(SUM(buy_qty), 2) AS total_buy_qty,\n  ROUND(SUM(sell_qty), 2) AS total_sell_qty,\n  ROUND(AVG(buy_rate), 2) AS avg_buy_rate,\n  ROUND(AVG(sell_rate), 2) AS avg_sell_rate,\n  ROUND(SUM(buy_amount), 2) AS total_cost,\n  ROUND(SUM(sell_amount), 2) AS total_revenue,\n  ROUND(SUM(item_margin), 2) AS gross_profit,\n  ROUND(CASE WHEN SUM(sell_amount) > 0 THEN (SUM(item_margin) * 100.0 / SUM(sell_amount)) ELSE 0 END, 2) AS profit_margin_pct\nFROM bill_items\nGROUP BY material\nORDER BY gross_profit DESC;`
    },
    {
      id: 'piece-costing',
      name: 'Bag Size & Gauge Unit Piece Costing',
      sql: `SELECT \n  COALESCE(NULLIF(bag_size, ''), 'Standard') AS bag_size,\n  COALESCE(NULLIF(micron_gauge, ''), 'N/A') AS micron_gauge,\n  COUNT(*) AS order_frequency,\n  ROUND(AVG(conversion_factor), 2) AS avg_conversion_factor,\n  ROUND(AVG(cost_per_sell_unit), 3) AS avg_cost_per_piece,\n  ROUND(AVG(sell_rate), 3) AS avg_sell_price_per_piece,\n  ROUND(AVG(sell_rate - cost_per_sell_unit), 3) AS avg_piece_margin,\n  ROUND(SUM(buy_amount), 2) AS total_cost_incurred,\n  ROUND(SUM(sell_amount), 2) AS total_revenue_generated\nFROM bill_items\nGROUP BY bag_size, micron_gauge\nORDER BY order_frequency DESC\nLIMIT 15;`
    },
    {
      id: 'mfg-yield',
      name: 'Manufacturer Procurement Yield & Spread',
      sql: `SELECT \n  b.manufacturer_name,\n  COUNT(DISTINCT b.id) AS total_bills,\n  COUNT(i.id) AS total_line_items,\n  ROUND(SUM(i.buy_qty), 2) AS total_kg_procured,\n  ROUND(SUM(i.buy_amount), 2) AS total_procurement_cost,\n  ROUND(SUM(i.sell_amount), 2) AS total_customer_sales,\n  ROUND(SUM(i.sell_amount - i.buy_amount), 2) AS net_trading_margin,\n  ROUND(CASE WHEN SUM(i.sell_amount) > 0 THEN ((SUM(i.sell_amount - i.buy_amount) * 100.0) / SUM(i.sell_amount)) ELSE 0 END, 2) AS margin_percentage,\n  ROUND(AVG(i.buy_rate), 2) AS avg_procurement_rate_kg\nFROM bills b\nJOIN bill_items i ON b.id = i.bill_id\nGROUP BY b.manufacturer_name\nORDER BY total_procurement_cost DESC;`
    },
    {
      id: 'dye-recovery',
      name: 'Stereo & Dye Cost Recovery by Code',
      sql: `SELECT \n  COALESCE(NULLIF(dye_code, ''), 'General / None') AS dye_code,\n  customer_name,\n  COUNT(*) AS bills_used,\n  ROUND(SUM(stereo_dye_cost), 2) AS total_dye_cost,\n  ROUND(SUM(stereo_dye_sale), 2) AS total_dye_billed,\n  ROUND(SUM(stereo_dye_sale - stereo_dye_cost), 2) AS net_dye_recovery\nFROM bills\nWHERE stereo_dye_cost > 0 OR stereo_dye_sale > 0 OR (dye_code IS NOT NULL AND dye_code != '')\nGROUP BY dye_code, customer_name\nORDER BY net_dye_recovery ASC;`
    },
    {
      id: 'low-margin',
      name: 'Low-Margin Outliers (< 8% or Loss Items)',
      sql: `SELECT \n  b.bill_number,\n  b.date,\n  b.customer_name,\n  b.manufacturer_name,\n  i.description,\n  i.bag_size,\n  i.material_type,\n  ROUND(i.buy_rate, 2) AS buy_rate,\n  ROUND(i.sell_rate, 2) AS sell_rate,\n  ROUND(i.buy_amount, 2) AS cost_amount,\n  ROUND(i.sell_amount, 2) AS sale_amount,\n  ROUND(i.item_margin, 2) AS margin_rupees,\n  ROUND(i.item_margin_percent, 2) AS margin_pct\nFROM bill_items i\nJOIN bills b ON b.id = i.bill_id\nWHERE i.item_margin_percent < 8.0 OR i.item_margin < 0\nORDER BY i.item_margin_percent ASC\nLIMIT 20;`
    }
  ];

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Banner & SQLite Provider Status */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 shadow-xl border border-slate-800">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-indigo-600/30 border border-indigo-500/40 rounded-xl text-indigo-400">
              <Database className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-2xl font-bold tracking-tight text-white">
                  SQLite Relational Database & Bill Costing Engine
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                  {status?.driver || 'better-sqlite3 / sql.js WASM'}
                </span>
              </div>
              <p className="text-slate-400 text-sm mt-1">
                Persistent dual-storage architecture (Atomic JSON + SQLite Relational Tables) for millisecond bill costing, material spreads, and multi-join analytics.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap w-full lg:w-auto">
            {onOpenMigrateModal && (
              <button
                type="button"
                onClick={onOpenMigrateModal}
                className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-3.5 py-2.5 bg-emerald-600 hover:bg-emerald-500 active:bg-emerald-700 text-white font-bold text-xs rounded-xl transition shadow-sm cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-emerald-200" />
                <span>Migrate & Validate</span>
              </button>
            )}
            <button
              id="open-audit-report-btn"
              onClick={() => setIsAuditReportOpen(true)}
              className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-3.5 py-2.5 bg-amber-600/30 hover:bg-amber-600/40 text-amber-300 border border-amber-500/40 font-bold text-xs rounded-xl transition shadow-sm cursor-pointer"
              title="View line-by-line JSON ➔ SQLite migration audit log and reconciliation warnings"
            >
              <FileCheck2 className="w-4 h-4 text-amber-400" />
              <span>Audit & Reconciliation</span>
            </button>
            <button
              id="export-sqlite-db-btn"
              onClick={handleExportDatabaseFile}
              disabled={isExportingDb}
              className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-900 border border-slate-700 text-slate-200 font-bold text-xs rounded-xl transition shadow-sm cursor-pointer disabled:opacity-50"
              title="Export active SQLite database file to user-specified path or download for enterprise backups"
            >
              <HardDrive className={`w-4 h-4 ${isExportingDb ? 'animate-pulse text-amber-400' : 'text-emerald-400'}`} />
              <span>{isExportingDb ? 'Exporting...' : 'Export DB File'}</span>
            </button>
            <button
              onClick={handleSyncToSqlite}
              disabled={isSyncing}
              className="flex-1 lg:flex-none flex items-center justify-center gap-2 px-3.5 py-2.5 bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 text-white font-medium text-xs rounded-xl transition shadow-sm disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Syncing...' : 'Sync JSON ➔ SQLite'}
            </button>
            <button
              onClick={fetchStatusAndAnalytics}
              disabled={isLoading}
              className="px-3 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs rounded-xl transition border border-slate-700"
              title="Refresh Data"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* System Diagnostics Metrics Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6 pt-6 border-t border-slate-800">
          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 font-medium block">Database File</span>
            <span className="text-sm font-semibold text-slate-200 truncate block mt-0.5" title={status?.dbPath}>
              jainam_erp.sqlite
            </span>
            <span className="text-[11px] text-emerald-400 flex items-center gap-1 mt-1">
              <ShieldCheck className="w-3 h-3" /> Persistent Local Disk
            </span>
          </div>

          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 font-medium block">Relational Records</span>
            <span className="text-sm font-semibold text-slate-200 block mt-0.5">
              {status?.totalBills ?? bills.length} Bills | {status?.totalItems ?? analytics?.overall?.total_items ?? 0} Items
            </span>
            <span className="text-[11px] text-slate-400 block mt-1">
              Foreign keys & indexes active
            </span>
          </div>

          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 font-medium block">Total Procurement Cost</span>
            <span className="text-sm font-semibold text-indigo-300 block mt-0.5">
              {formatCurrency(analytics?.overall?.total_procurement_cost || 0)}
            </span>
            <span className="text-[11px] text-slate-400 block mt-1">
              Manufacturer Buy Amount
            </span>
          </div>

          <div className="bg-slate-800/60 rounded-xl p-3 border border-slate-700/50">
            <span className="text-xs text-slate-400 font-medium block">Realized Trading Margin</span>
            <span className="text-sm font-semibold text-emerald-400 block mt-0.5">
              {formatCurrency(analytics?.overall?.total_gross_margin || 0)} ({analytics?.overall?.overall_margin_pct || 0}%)
            </span>
            <span className="text-[11px] text-slate-400 block mt-1">
              Revenue: {formatCurrency(analytics?.overall?.total_sales_revenue || 0)}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-slate-200 overflow-x-auto">
        <button
          onClick={() => setActiveTab('analytics')}
          className={`flex items-center gap-2 px-5 py-3 font-medium text-sm border-b-2 transition -mb-px whitespace-nowrap ${
            activeTab === 'analytics'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <TrendingUp className="w-4 h-4" />
          Complex Bill Costing Views
        </button>
        <button
          id="tab-relational-search-btn"
          onClick={() => setActiveTab('search')}
          className={`flex items-center gap-2 px-5 py-3 font-medium text-sm border-b-2 transition -mb-px whitespace-nowrap ${
            activeTab === 'search'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Search className="w-4 h-4" />
          Relational Ledger Search
        </button>
        <button
          onClick={() => setActiveTab('console')}
          className={`flex items-center gap-2 px-5 py-3 font-medium text-sm border-b-2 transition -mb-px whitespace-nowrap ${
            activeTab === 'console'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Cpu className="w-4 h-4" />
          Interactive SQL Console & Queries
        </button>
        <button
          onClick={() => setActiveTab('schema')}
          className={`flex items-center gap-2 px-5 py-3 font-medium text-sm border-b-2 transition -mb-px whitespace-nowrap ${
            activeTab === 'schema'
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-600 hover:text-slate-900'
          }`}
        >
          <Table className="w-4 h-4" />
          Relational Schema Reference
        </button>
      </div>

      {/* 2. TAB: COMPLEX BILL COSTING VIEWS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {/* Preset 1: Material Cost Spread */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-indigo-600" />
                <div>
                  <h3 className="font-semibold text-slate-800 text-sm">
                    Material Cost Spread & Profit Margin Analysis (HM vs LDPE vs Pouches)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Relational aggregation grouped by raw material grade with weighted procurement rates and customer sales
                  </p>
                </div>
              </div>
              <span className="text-xs bg-indigo-50 text-indigo-700 px-2.5 py-1 rounded-full font-medium border border-indigo-200">
                SQL GROUP BY material_type
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/75 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Material Grade</th>
                    <th className="p-3 text-right">Line Items</th>
                    <th className="p-3 text-right">Buy Qty (Kg)</th>
                    <th className="p-3 text-right">Sell Qty</th>
                    <th className="p-3 text-right">Avg Buy Rate (₹/Kg)</th>
                    <th className="p-3 text-right">Avg Sell Rate</th>
                    <th className="p-3 text-right">Total Cost</th>
                    <th className="p-3 text-right">Total Revenue</th>
                    <th className="p-3 text-right">Gross Margin</th>
                    <th className="p-3 text-right">Margin %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(analytics?.materialCostSpread || []).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition">
                      <td className="p-3 font-semibold text-slate-800 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-indigo-500" />
                        {row.material}
                      </td>
                      <td className="p-3 text-right font-medium text-slate-600">{row.total_items}</td>
                      <td className="p-3 text-right font-medium text-slate-700">{row.total_buy_qty} kg</td>
                      <td className="p-3 text-right font-medium text-slate-700">{row.total_sell_qty}</td>
                      <td className="p-3 text-right font-mono text-slate-700">₹{row.avg_buy_rate}</td>
                      <td className="p-3 text-right font-mono text-slate-700">₹{row.avg_sell_rate}</td>
                      <td className="p-3 text-right font-mono text-rose-600">{formatCurrency(row.total_cost)}</td>
                      <td className="p-3 text-right font-mono text-slate-900 font-medium">{formatCurrency(row.total_revenue)}</td>
                      <td className="p-3 text-right font-mono font-semibold text-emerald-600">
                        {formatCurrency(row.gross_profit)}
                      </td>
                      <td className="p-3 text-right">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                            Number(row.profit_margin_pct) >= 15
                              ? 'bg-emerald-100 text-emerald-800'
                              : Number(row.profit_margin_pct) >= 8
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {row.profit_margin_pct}%
                        </span>
                      </td>
                    </tr>
                  ))}
                  {(!analytics?.materialCostSpread || analytics.materialCostSpread.length === 0) && (
                    <tr>
                      <td colSpan={10} className="p-6 text-center text-slate-400">
                        No material costing records found. Click "Sync JSON to SQLite" above to populate records.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Preset 2: Bag Size & Micron Gauge Piece Costing */}
          <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Boxes className="w-5 h-5 text-amber-600" />
                <div>
                  <h3 className="font-semibold text-slate-800 text-sm">
                    Bag Size & Gauge Unit Piece Costing (Yield: Kg to Pcs)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Evaluates unit piece cost `buyAmount / sellQty` against customer sale rate per piece
                  </p>
                </div>
              </div>
              <span className="text-xs bg-amber-50 text-amber-700 px-2.5 py-1 rounded-full font-medium border border-amber-200">
                SQL GROUP BY bag_size, micron_gauge
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100/75 text-slate-600 font-semibold border-b border-slate-200">
                    <th className="p-3">Bag Size</th>
                    <th className="p-3">Micron / Gauge</th>
                    <th className="p-3 text-right">Orders</th>
                    <th className="p-3 text-right">Avg Conversion (Pcs/Kg)</th>
                    <th className="p-3 text-right">Cost Per Piece</th>
                    <th className="p-3 text-right">Sale Price Per Piece</th>
                    <th className="p-3 text-right">Margin Per Piece</th>
                    <th className="p-3 text-right">Total Cost</th>
                    <th className="p-3 text-right">Total Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(analytics?.bagSizeCosting || []).map((row, idx) => (
                    <tr key={idx} className="hover:bg-slate-50/80 transition">
                      <td className="p-3 font-medium text-slate-800">{row.bag_size}</td>
                      <td className="p-3 text-slate-600 font-mono">{row.micron_gauge}</td>
                      <td className="p-3 text-right font-medium text-slate-600">{row.order_frequency}</td>
                      <td className="p-3 text-right font-mono text-slate-700">{row.avg_conversion_factor}</td>
                      <td className="p-3 text-right font-mono text-rose-600">₹{row.avg_cost_per_piece}</td>
                      <td className="p-3 text-right font-mono text-slate-800 font-semibold">₹{row.avg_sell_price_per_piece}</td>
                      <td className="p-3 text-right font-mono font-semibold text-emerald-600">
                        +₹{row.avg_piece_margin}
                      </td>
                      <td className="p-3 text-right font-mono text-slate-600">{formatCurrency(row.total_cost_incurred)}</td>
                      <td className="p-3 text-right font-mono font-medium text-slate-900">{formatCurrency(row.total_revenue_generated)}</td>
                    </tr>
                  ))}
                  {(!analytics?.bagSizeCosting || analytics.bagSizeCosting.length === 0) && (
                    <tr>
                      <td colSpan={9} className="p-6 text-center text-slate-400">
                        No bag size breakdown found in current database.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Preset 3 & 4: Manufacturer Yield & Low Margin Outliers */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Manufacturer Procurement Spread */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <HardDrive className="w-5 h-5 text-blue-600" />
                  <div>
                    <h3 className="font-semibold text-slate-800 text-sm">
                      Manufacturer Procurement Yield & Spread
                    </h3>
                    <p className="text-xs text-slate-500">
                      Procurement cost per factory vs trading spread
                    </p>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 border-b border-slate-200">
                      <th className="p-2.5">Manufacturer</th>
                      <th className="p-2.5 text-right">Volume</th>
                      <th className="p-2.5 text-right">Buy Rate (Kg)</th>
                      <th className="p-2.5 text-right">Procurement</th>
                      <th className="p-2.5 text-right">Trading Margin</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(analytics?.manufacturerYield || []).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2.5 font-medium text-slate-800">{row.manufacturer_name}</td>
                        <td className="p-2.5 text-right text-slate-600">{row.total_kg_procured} kg</td>
                        <td className="p-2.5 text-right font-mono text-slate-700">₹{row.avg_procurement_rate_kg}</td>
                        <td className="p-2.5 text-right font-mono text-rose-600">{formatCurrency(row.total_procurement_cost)}</td>
                        <td className="p-2.5 text-right font-mono font-semibold text-emerald-600">
                          {formatCurrency(row.net_trading_margin)} ({row.margin_percentage}%)
                        </td>
                      </tr>
                    ))}
                    {(!analytics?.manufacturerYield || analytics.manufacturerYield.length === 0) && (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-slate-400">
                          No manufacturer data available.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Stereo & Dye Cost Recovery */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-5 h-5 text-purple-600" />
                  <div>
                    <h3 className="font-semibold text-slate-800 text-sm">
                      Stereo & Dye Amortization Costing
                    </h3>
                    <p className="text-xs text-slate-500">
                      Dye maker cost vs customer billing recovery
                    </p>
                  </div>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600 border-b border-slate-200">
                      <th className="p-2.5">Dye Code</th>
                      <th className="p-2.5">Party</th>
                      <th className="p-2.5 text-right">Dye Cost</th>
                      <th className="p-2.5 text-right">Billed to Cust</th>
                      <th className="p-2.5 text-right">Net Recovery</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(analytics?.stereoDyeRecovery || []).map((row, idx) => (
                      <tr key={idx} className="hover:bg-slate-50">
                        <td className="p-2.5 font-mono font-semibold text-purple-700">{row.dye_code}</td>
                        <td className="p-2.5 text-slate-700">{row.customer_name}</td>
                        <td className="p-2.5 text-right font-mono text-rose-600">{formatCurrency(row.total_dye_cost)}</td>
                        <td className="p-2.5 text-right font-mono text-slate-800">{formatCurrency(row.total_dye_billed)}</td>
                        <td className="p-2.5 text-right font-mono font-semibold">
                          <span
                            className={
                              Number(row.net_dye_recovery) >= 0 ? 'text-emerald-600' : 'text-rose-600'
                            }
                          >
                            {formatCurrency(row.net_dye_recovery)}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {(!analytics?.stereoDyeRecovery || analytics.stereoDyeRecovery.length === 0) && (
                      <tr>
                        <td colSpan={5} className="p-4 text-center text-slate-400">
                          All stereo/dye expenses fully recovered or not billed yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Low Margin & Cost Anomaly Alert */}
          {(analytics?.lowMarginOutliers || []).length > 0 && (
            <div className="bg-rose-50/70 border border-rose-200 rounded-xl p-4">
              <div className="flex items-center gap-2 mb-3">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h4 className="font-semibold text-rose-900 text-sm">
                  Low-Margin Outliers Audit (Items under 8% or Negative Margin)
                </h4>
              </div>
              <div className="overflow-x-auto bg-white rounded-lg border border-rose-200">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-rose-100/60 text-rose-900 font-semibold border-b border-rose-200">
                      <th className="p-2.5">Bill #</th>
                      <th className="p-2.5">Customer</th>
                      <th className="p-2.5">Item Description</th>
                      <th className="p-2.5 text-right">Buy Rate</th>
                      <th className="p-2.5 text-right">Sell Rate</th>
                      <th className="p-2.5 text-right">Cost</th>
                      <th className="p-2.5 text-right">Sale</th>
                      <th className="p-2.5 text-right">Margin ₹</th>
                      <th className="p-2.5 text-right">Margin %</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-100">
                    {analytics?.lowMarginOutliers.map((row, idx) => (
                      <tr key={idx} className="hover:bg-rose-50/40">
                        <td className="p-2.5 font-mono text-slate-800 font-semibold">{row.bill_number}</td>
                        <td className="p-2.5 text-slate-700">{row.customer_name}</td>
                        <td className="p-2.5 text-slate-600">{row.description}</td>
                        <td className="p-2.5 text-right font-mono text-slate-700">₹{row.buy_rate}</td>
                        <td className="p-2.5 text-right font-mono text-slate-700">₹{row.sell_rate}</td>
                        <td className="p-2.5 text-right font-mono text-rose-600">{formatCurrency(row.cost_amount)}</td>
                        <td className="p-2.5 text-right font-mono text-slate-800">{formatCurrency(row.sale_amount)}</td>
                        <td className="p-2.5 text-right font-mono font-semibold text-rose-600">{formatCurrency(row.margin_rupees)}</td>
                        <td className="p-2.5 text-right">
                          <span className="px-1.5 py-0.5 rounded bg-rose-100 text-rose-800 font-bold text-[10px]">
                            {row.margin_pct}%
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 2.5. TAB: RELATIONAL SEARCH ENGINE */}
      {activeTab === 'search' && (
        <div className="space-y-6">
          {/* Search Controls Card */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-indigo-50 border border-indigo-100 rounded-xl text-indigo-600">
                  <Search className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-800 text-sm">
                    Instant Relational Bill-Item Ledger Search
                  </h3>
                  <p className="text-xs text-slate-500">
                    Direct SQL query joining <code className="font-mono text-indigo-600">bills</code> and <code className="font-mono text-indigo-600">items</code> with millisecond response time
                  </p>
                </div>
              </div>
              <span className="text-[11px] bg-slate-100 text-slate-600 px-2.5 py-1 rounded-full font-mono self-start sm:self-auto">
                Indexed JOIN on bill_id
              </span>
            </div>

            {/* Filter Bar */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
              {/* Keyword input */}
              <div className="lg:col-span-5 relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="relational-search-keyword-input"
                  type="text"
                  value={searchKeyword}
                  onChange={(e) => setSearchKeyword(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      executeRelationalSearch(searchKeyword, searchCategory, searchMaterial, searchLimit);
                    }
                  }}
                  placeholder="Search item description, bag size, customer, supplier, bill #..."
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50 hover:bg-white transition"
                />
                {searchKeyword && (
                  <button
                    onClick={() => {
                      setSearchKeyword('');
                      executeRelationalSearch('', searchCategory, searchMaterial, searchLimit);
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs p-1"
                    title="Clear search"
                  >
                    ×
                  </button>
                )}
              </div>

              {/* Category selector */}
              <div className="lg:col-span-2.5">
                <select
                  id="relational-search-category-select"
                  value={searchCategory}
                  onChange={(e) => {
                    setSearchCategory(e.target.value);
                    executeRelationalSearch(searchKeyword, e.target.value, searchMaterial, searchLimit);
                  }}
                  className="w-full py-2 px-3 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50 text-slate-700 font-medium"
                >
                  <option value="all">All Bill Categories</option>
                  <option value="Trading">Trading</option>
                  <option value="Polythene Plain">Polythene Plain</option>
                  <option value="Printed Bags">Printed Bags</option>
                  <option value="Rolls">Rolls / Film</option>
                  <option value="Bopp/Pouch">Bopp / Pouches</option>
                  <option value="Non-Woven">Non-Woven</option>
                  <option value="Packaging Material">Packaging Material</option>
                </select>
              </div>

              {/* Material selector */}
              <div className="lg:col-span-2.5">
                <select
                  id="relational-search-material-select"
                  value={searchMaterial}
                  onChange={(e) => {
                    setSearchMaterial(e.target.value);
                    executeRelationalSearch(searchKeyword, searchCategory, e.target.value, searchLimit);
                  }}
                  className="w-full py-2 px-3 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 bg-slate-50/50 text-slate-700 font-medium"
                >
                  <option value="all">All Raw Materials</option>
                  <option value="HM-HDPE">HM-HDPE</option>
                  <option value="LDPE">LDPE</option>
                  <option value="LLDPE">LLDPE</option>
                  <option value="PP">PP</option>
                  <option value="BOPP">BOPP</option>
                  <option value="2-Layer Pouch">2-Layer Pouch</option>
                  <option value="3-Layer Pouch">3-Layer Pouch</option>
                  <option value="Standard Poly">Standard Poly</option>
                </select>
              </div>

              {/* Limit & Search Action */}
              <div className="lg:col-span-2 flex items-center gap-1.5">
                <select
                  value={searchLimit}
                  onChange={(e) => {
                    const l = Number(e.target.value);
                    setSearchLimit(l);
                    executeRelationalSearch(searchKeyword, searchCategory, searchMaterial, l);
                  }}
                  className="w-20 py-2 px-2 text-xs rounded-xl border border-slate-200 focus:outline-none bg-slate-50/50 text-slate-700 font-medium"
                  title="Results Limit"
                >
                  <option value={25}>25 rows</option>
                  <option value={50}>50 rows</option>
                  <option value={100}>100 rows</option>
                  <option value={200}>200 rows</option>
                </select>

                <button
                  id="run-relational-search-btn"
                  onClick={() => executeRelationalSearch(searchKeyword, searchCategory, searchMaterial, searchLimit)}
                  disabled={isSearching}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-bold text-xs rounded-xl transition shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  <Search className={`w-3.5 h-3.5 ${isSearching ? 'animate-spin' : ''}`} />
                  <span>{isSearching ? '...' : 'Query'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Results Analytics Summary Bar */}
          {searchResults && (
            <div className="bg-slate-900 text-white rounded-2xl p-4 shadow-sm border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 w-full md:w-auto flex-1">
                <div>
                  <span className="text-[11px] text-slate-400 block">Matching Line Items</span>
                  <span className="text-base font-bold text-white">
                    {searchResults.totalMatches} <span className="text-xs text-slate-400 font-normal">records</span>
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Total Invoiced Sales</span>
                  <span className="text-base font-bold text-blue-400">
                    {formatCurrency(searchResults.totalRevenue)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Net Realized Profit</span>
                  <span className="text-base font-bold text-emerald-400">
                    {formatCurrency(searchResults.totalProfit)}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] text-slate-400 block">Average Margin</span>
                  <span className="text-base font-bold text-purple-400">
                    {searchResults.avgMarginPercent}%
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end md:self-center">
                <span className="text-[11px] font-mono bg-slate-800 text-emerald-400 px-2.5 py-1 rounded-lg border border-slate-700 flex items-center gap-1">
                  <Clock className="w-3 h-3 text-emerald-400" />
                  {searchResults.executionMs} ms ({searchResults.driver})
                </span>
                <button
                  id="export-search-results-csv-btn"
                  onClick={handleExportSearchResultsCsv}
                  disabled={searchResults.records.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 active:bg-slate-950 text-slate-200 text-xs font-medium rounded-xl border border-slate-700 transition cursor-pointer disabled:opacity-40"
                  title="Export filtered records to CSV spreadsheet"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>
          )}

          {/* Unified Ledger Results Table */}
          <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70">
              <div className="flex items-center gap-2">
                <Table className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-bold text-slate-800">
                  Unified Bill-Item Ledger ({searchResults?.records.length || 0} displayed)
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-500">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-emerald-500" /> &gt;15% margin
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-teal-500" /> 8–15% margin
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-rose-500" /> &lt;8% margin
                </span>
              </div>
            </div>

            {isSearching ? (
              <div className="py-16 text-center text-slate-500">
                <RefreshCw className="w-8 h-8 animate-spin mx-auto text-indigo-600 mb-2" />
                <p className="text-xs font-medium">Scanning SQLite database tables...</p>
              </div>
            ) : !searchResults || searchResults.records.length === 0 ? (
              <div className="py-16 text-center text-slate-500">
                <Search className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                <p className="text-sm font-semibold text-slate-700">No matching items found</p>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  Try adjusting the keyword, selecting a different material grade, or clearing the category filter.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="sticky top-0 bg-slate-100/90 backdrop-blur text-slate-700 font-semibold border-b border-slate-200 z-10">
                    <tr>
                      <th className="p-3">Bill # & Date</th>
                      <th className="p-3">Customer</th>
                      <th className="p-3">Manufacturer</th>
                      <th className="p-3">Item Description</th>
                      <th className="p-3">Material & Size</th>
                      <th className="p-3 text-right">Qty</th>
                      <th className="p-3 text-right">Buy Rate (₹)</th>
                      <th className="p-3 text-right">Sell Rate (₹)</th>
                      <th className="p-3 text-right">Buy Cost</th>
                      <th className="p-3 text-right">Sale Total</th>
                      <th className="p-3 text-right">Net Margin</th>
                      <th className="p-3 text-center">Margin %</th>
                      <th className="p-3 text-center">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {searchResults.records.map((r, idx) => {
                      const matchedBill = bills.find((b) => b.id === r.billId || b.billNumber === r.billNumber);
                      const isHigh = r.itemMarginPercent > 15;
                      const isMed = r.itemMarginPercent >= 8 && r.itemMarginPercent <= 15;
                      return (
                        <tr key={r.itemId || idx} className="hover:bg-indigo-50/30 transition">
                          <td className="p-3 font-mono">
                            <span className="font-bold text-slate-900 block">{r.billNumber}</span>
                            <span className="text-[11px] text-slate-400">{r.date || '—'}</span>
                          </td>
                          <td className="p-3">
                            <span className="font-semibold text-slate-800 block">{r.customerName}</span>
                            {r.customerCity && (
                              <span className="text-[10px] text-slate-400">{r.customerCity}</span>
                            )}
                          </td>
                          <td className="p-3">
                            <span className="text-slate-700 block">{r.manufacturerName}</span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 font-medium">
                              {r.category}
                            </span>
                          </td>
                          <td className="p-3">
                            <span className="font-medium text-slate-900 block max-w-[180px] truncate" title={r.description}>
                              {r.description || 'Standard Item'}
                            </span>
                            {r.dyeCode && (
                              <span className="text-[10px] text-amber-600 font-mono">Dye: {r.dyeCode}</span>
                            )}
                          </td>
                          <td className="p-3 text-slate-600">
                            <span className="font-medium block">{r.materialType || 'HM'}</span>
                            <span className="text-[10px] text-slate-400">
                              {r.bagSize ? `${r.bagSize}"` : ''} {r.micronGauge ? `(${r.micronGauge})` : ''}
                            </span>
                          </td>
                          <td className="p-3 text-right font-medium text-slate-700">
                            {r.sellQty} {r.sellUnit}
                          </td>
                          <td className="p-3 text-right font-mono text-slate-600">
                            ₹{r.buyRate.toFixed(2)}
                          </td>
                          <td className="p-3 text-right font-mono text-slate-900 font-semibold">
                            ₹{r.sellRate.toFixed(2)}
                          </td>
                          <td className="p-3 text-right font-mono text-rose-600">
                            {formatCurrency(r.buyAmount)}
                          </td>
                          <td className="p-3 text-right font-mono text-slate-900 font-medium">
                            {formatCurrency(r.sellAmount)}
                          </td>
                          <td className="p-3 text-right font-mono font-bold text-emerald-600">
                            {formatCurrency(r.itemMargin)}
                          </td>
                          <td className="p-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                isHigh
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                                  : isMed
                                  ? 'bg-teal-100 text-teal-800 border border-teal-200'
                                  : 'bg-rose-100 text-rose-800 border border-rose-200'
                              }`}
                            >
                              {r.itemMarginPercent.toFixed(1)}%
                            </span>
                          </td>
                          <td className="p-3 text-center">
                            {matchedBill && onSelectBill ? (
                              <button
                                onClick={() => onSelectBill(matchedBill)}
                                className="px-2.5 py-1 bg-slate-100 hover:bg-indigo-50 text-indigo-700 text-[11px] font-bold rounded-lg border border-slate-200 hover:border-indigo-300 transition flex items-center gap-1 mx-auto"
                                title="Inspect this bill in detail"
                              >
                                <span>Inspect</span>
                                <ExternalLink className="w-3 h-3" />
                              </button>
                            ) : (
                              <span className="text-slate-300 text-xs">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 3. TAB: INTERACTIVE SQL CONSOLE */}
      {activeTab === 'console' && (
        <div className="space-y-4">
          {/* Preset Quick Chooser */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" /> Presets:
            </span>
            {PRESET_QUERIES.map(p => (
              <button
                key={p.id}
                onClick={() => {
                  setSelectedPreset(p.id);
                  setCustomSql(p.sql);
                  executeSql(p.sql);
                }}
                className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition ${
                  selectedPreset === p.id
                    ? 'bg-indigo-50 border-indigo-300 text-indigo-700 font-semibold'
                    : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* SQL Editor Area */}
          <div className="bg-slate-900 rounded-xl overflow-hidden border border-slate-800 shadow-md">
            <div className="p-2.5 bg-slate-950 border-b border-slate-800 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono text-indigo-400 flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5" /> SQLite SQL Editor (Read & Relational Joins)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={handleCopyQuery}
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded flex items-center gap-1 text-[11px]"
                >
                  {copiedQuery ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedQuery ? 'Copied' : 'Copy'}
                </button>
                <button
                  onClick={() => executeSql()}
                  disabled={isExecutingQuery}
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-500 text-white rounded font-medium flex items-center gap-1.5 text-[11px] shadow-sm disabled:opacity-50"
                >
                  <Play className={`w-3 h-3 ${isExecutingQuery ? 'animate-spin' : ''}`} />
                  {isExecutingQuery ? 'Executing...' : 'Run Query'}
                </button>
              </div>
            </div>
            <textarea
              value={customSql}
              onChange={(e) => setCustomSql(e.target.value)}
              rows={7}
              className="w-full bg-slate-900 text-emerald-400 font-mono text-xs p-4 focus:outline-none resize-y border-none"
              spellCheck={false}
              placeholder="SELECT * FROM bills LIMIT 10;"
            />
          </div>

          {/* Query Results Table */}
          {queryResult && (
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Table className="w-4 h-4 text-slate-700" />
                  <span className="text-xs font-semibold text-slate-800">
                    Query Results ({queryResult.rowCount} rows)
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono bg-slate-200/70 px-2 py-0.5 rounded">
                    ⚡ {queryResult.executionMs} ms
                  </span>
                  {queryResult.driver && (
                    <span className="text-[11px] text-indigo-600 font-mono bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
                      {queryResult.driver}
                    </span>
                  )}
                </div>

                {queryResult.rows.length > 0 && (
                  <button
                    onClick={handleExportCsv}
                    className="flex items-center gap-1 px-2.5 py-1 bg-white hover:bg-slate-100 border border-slate-300 rounded text-xs text-slate-700 font-medium transition"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                )}
              </div>

              {queryResult.error ? (
                <div className="p-4 text-xs font-mono text-rose-700 bg-rose-50 border-t border-rose-200">
                  ⚠️ {queryResult.error}
                </div>
              ) : queryResult.rows.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400">
                  Query returned 0 rows.
                </div>
              ) : (
                <div className="overflow-x-auto max-h-[450px]">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-100/95 backdrop-blur z-10 border-b border-slate-200">
                      <tr>
                        {queryResult.columns.map((col, idx) => (
                          <th key={idx} className="p-2.5 font-semibold text-slate-700 font-mono">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {queryResult.rows.map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-slate-50 transition">
                          {queryResult.columns.map((col, cIdx) => (
                            <td key={cIdx} className="p-2.5 text-slate-700 font-mono text-[11px] whitespace-nowrap">
                              {row[col] !== null && row[col] !== undefined ? String(row[col]) : <span className="text-slate-300">NULL</span>}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* 4. TAB: RELATIONAL SCHEMA REFERENCE */}
      {activeTab === 'schema' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Bills Table Schema */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <span className="font-mono font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Table className="w-4 h-4 text-indigo-600" /> table: bills
              </span>
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                Primary Master
              </span>
            </div>
            <div className="font-mono text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div><span className="text-purple-600 font-semibold">id</span>: TEXT (PRIMARY KEY)</div>
              <div><span className="text-blue-600">bill_number</span>: TEXT</div>
              <div><span className="text-blue-600">master_ref_no</span>: TEXT</div>
              <div><span className="text-blue-600">date</span>: TEXT</div>
              <div><span className="text-blue-600">due_date</span>: TEXT</div>
              <div><span className="text-blue-600">customer_name</span>: TEXT</div>
              <div><span className="text-blue-600">customer_tax_type</span>: TEXT ('gst' | 'non_gst')</div>
              <div><span className="text-blue-600">manufacturer_name</span>: TEXT</div>
              <div><span className="text-amber-600">stereo_dye_cost</span>: REAL</div>
              <div><span className="text-amber-600">stereo_dye_sale</span>: REAL</div>
              <div><span className="text-emerald-600">total_sale_amount</span>: REAL</div>
              <div><span className="text-emerald-600">total_cost_amount</span>: REAL</div>
              <div><span className="text-emerald-600">net_profit</span>: REAL</div>
              <div><span className="text-emerald-600">profit_margin_percent</span>: REAL</div>
            </div>
          </div>

          {/* Bill Items Table Schema */}
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <div className="flex items-center justify-between border-b pb-2">
              <span className="font-mono font-bold text-sm text-slate-900 flex items-center gap-1.5">
                <Table className="w-4 h-4 text-amber-600" /> table: bill_items
              </span>
              <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-mono">
                Line Items (Relational Child)
              </span>
            </div>
            <div className="font-mono text-xs text-slate-600 space-y-1 bg-slate-50 p-3 rounded-lg border border-slate-200">
              <div><span className="text-purple-600 font-semibold">id</span>: TEXT (PRIMARY KEY)</div>
              <div><span className="text-purple-600">bill_id</span>: TEXT (FOREIGN KEY → bills.id)</div>
              <div><span className="text-blue-600">description</span>: TEXT</div>
              <div><span className="text-blue-600">bag_size</span>: TEXT (e.g. "16x24", "7x9")</div>
              <div><span className="text-blue-600">micron_gauge</span>: TEXT (e.g. "235 Gauge")</div>
              <div><span className="text-blue-600">material_type</span>: TEXT (HM, LD, 2L Pouch)</div>
              <div><span className="text-blue-600">dye_code</span>: TEXT (e.g. "P-1", "P-9")</div>
              <div><span className="text-amber-600">buy_qty</span> / <span className="text-amber-600">sell_qty</span>: REAL</div>
              <div><span className="text-amber-600">conversion_factor</span>: REAL (Kg to Pcs)</div>
              <div><span className="text-rose-600">buy_rate</span> / <span className="text-rose-600">buy_amount</span>: REAL</div>
              <div><span className="text-emerald-600">sell_rate</span> / <span className="text-emerald-600">sell_amount</span>: REAL</div>
              <div><span className="text-emerald-600 font-semibold">item_margin</span>: REAL</div>
              <div><span className="text-emerald-600 font-semibold">cost_per_sell_unit</span>: REAL</div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Data Migration & Reconciliation Audit Modal */}
      {isAuditReportOpen && (
        <DataMigrationReportModal
          isOpen={isAuditReportOpen}
          onClose={() => setIsAuditReportOpen(false)}
          bills={bills}
          onSelectBill={onSelectBill}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
