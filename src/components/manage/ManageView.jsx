import { computeShopAudit } from '../../engine/unitEconomics.js';
import { DailyCloseCard } from './DailyCloseCard.jsx';
import { ProfitAuditStrip } from './ProfitAuditStrip.jsx';

export function ManageView({
  shopContext,
  catalog,
  dailyLogs,
  decisionMemory,
  onSaveDailyLog,
  onSimulate14DaysPassed,
}) {
  const audit = computeShopAudit(shopContext, catalog, dailyLogs);

  return (
    <div className="space-y-6">
      <ProfitAuditStrip audit={audit} monthlyOverhead={shopContext.monthly_overhead} />

      <DailyCloseCard
        catalog={catalog}
        decisionMemory={decisionMemory}
        loggedDays={audit.loggedDays}
        onSaveDailyLog={onSaveDailyLog}
        onSimulate14DaysPassed={onSimulate14DaysPassed}
      />
    </div>
  );
}
