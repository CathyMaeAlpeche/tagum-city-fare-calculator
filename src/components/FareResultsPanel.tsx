import React from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  Fuel,
  Info,
  RefreshCw,
  Route as RouteIcon,
} from 'lucide-react';
import {ComputedRouteOption} from '../types/location';
import {
  FareBreakdown,
  FareSettings,
  formatPeso,
  formatUpdatedTimestamp,
  VehicleType,
} from '../utils/fareCalculator';

interface FareResultsPanelProps {
  vehicle: VehicleType;
  settings: FareSettings;
  routes: ComputedRouteOption[];
  selectedRouteIndex: number;
  onSelectRouteIndex: (index: number) => void;
  breakdown: FareBreakdown | null;
  isLoading: boolean;
  error: string | null;
  onRetryRoute: () => void;
  onLoadBenchmarkRoute: () => void;
  onJumpToFuel: () => void;
}

export const FareResultsPanel: React.FC<FareResultsPanelProps> = ({
  vehicle,
  settings,
  routes,
  selectedRouteIndex,
  onSelectRouteIndex,
  breakdown,
  isLoading,
  error,
  onRetryRoute,
  onLoadBenchmarkRoute,
  onJumpToFuel,
}) => {
  const [showFormula, setShowFormula] = React.useState(true);
  const rate = settings.rates[vehicle];

  if (isLoading) {
    return (
      <div className="bg-white border border-[#EED9E2] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="h-5 w-44 bg-[#FBEAF1] rounded-lg animate-pulse" />
          <div className="h-5 w-20 bg-[#FBEAF1] rounded-lg animate-pulse" />
        </div>
        <div className="h-20 w-full bg-[#FFF5F8] rounded-xl animate-pulse" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-14 bg-[#FFF5F8] rounded-xl animate-pulse" />
          <div className="h-14 bg-[#FFF5F8] rounded-xl animate-pulse" />
          <div className="h-14 bg-[#FFF5F8] rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="bg-white border border-[#FECACA] rounded-2xl p-6"
      >
        <div className="flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-[#DC2626] mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <h3 className="text-base font-semibold text-[#7F1D1D]">
              Route Calculation Unavailable
            </h3>
            <p className="mt-1 text-sm text-[#6B4C56] leading-relaxed">
              {error}
            </p>
            <button
              type="button"
              onClick={onRetryRoute}
              className="mt-3 inline-flex items-center gap-2 px-4 py-2 min-h-[40px] rounded-xl bg-[#D6457A] text-white text-sm font-semibold hover:bg-[#BE3567] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Retry Route</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!breakdown) {
    return (
      <div className="bg-white border border-[#EED9E2] rounded-2xl p-6">
        <h3 className="text-base font-semibold text-[#231820]">
          Ready to Calculate Your Tagum City Fare
        </h3>
        <p className="mt-1.5 text-sm text-[#6D5360] leading-relaxed">
          Choose a pickup point and destination using the search boxes, GPS,
          map pins, or the 118-place Tagum City directory below. Distances and
          durations are computed from actual road routes.
        </p>
        <div className="mt-4 pt-4 border-t border-[#F4E4EB] flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs text-[#7D6370]">
            Current gas price:{' '}
            <span className="font-mono-num font-semibold text-[#231820]">
              {formatPeso(settings.gasoline.pricePerLiter, 2)}/L
            </span>
          </div>
          <button
            type="button"
            onClick={onLoadBenchmarkRoute}
            className="inline-flex items-center gap-2 px-4 py-2 min-h-[42px] rounded-xl bg-[#FDECF2] text-[#9E2452] hover:bg-[#FADAE6] text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RouteIcon className="w-3.5 h-3.5" />
            <span>Try Davnor → TCNHS Route</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#EED9E2] rounded-2xl p-5 sm:p-6">
      {/* Alternative Routes Switcher */}
      {routes.length > 1 && (
        <div className="mb-5 pb-4 border-b border-[#F4E4EB]">
          <div className="text-xs font-semibold text-[#6D5360] mb-2">
            Available Road Routes ({routes.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {routes.map((opt, idx) => {
              const active = idx === selectedRouteIndex;
              const km = (opt.distanceMeters / 1000).toFixed(1);
              const mins = Math.max(1, Math.round(opt.durationMillis / 60000));
              return (
                <button
                  key={opt.index}
                  type="button"
                  onClick={() => onSelectRouteIndex(idx)}
                  className={`text-left px-3.5 py-2.5 min-h-[44px] rounded-xl border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#FDECF2] border-[#D6457A] text-[#6B1D3E]'
                      : 'bg-white border-[#EED9E2] text-[#4E3944] hover:border-[#D9A9BC]'
                  }`}
                >
                  <div className="text-xs font-semibold truncate">
                    {opt.label}
                  </div>
                  <div className="text-xs font-mono-num mt-0.5 text-[#7A5E6B]">
                    {km} km · {mins} mins
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Primary Fare Hero Summary */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#F4E4EB]">
        <div>
          <div className="text-xs font-medium text-[#7D6370]">
            Suggested Fair Fare · {rate.label}
          </div>
          <div className="mt-1 flex items-baseline gap-2.5">
            <span className="text-4xl font-bold tracking-tight text-[#B83265] font-mono-num">
              {formatPeso(breakdown.suggestedFairFare)}
            </span>
            <span className="text-xs text-[#6D5360] font-mono-num">
              ({formatPeso(breakdown.effectivePesoPerKm, 2)}/km)
            </span>
          </div>
        </div>

        <div className="flex items-center gap-5 text-sm">
          <div>
            <div className="text-xs text-[#7D6370]">Min Fair</div>
            <div className="font-mono-num font-semibold text-[#231820]">
              {formatPeso(breakdown.estimatedMinFare)}
            </div>
          </div>
          <div className="h-8 w-px bg-[#F1DCE5]" aria-hidden="true" />
          <div>
            <div className="text-xs text-[#7D6370]">Max Reasonable</div>
            <div className="font-mono-num font-semibold text-[#231820]">
              {formatPeso(breakdown.estimatedMaxFare)}
            </div>
          </div>
        </div>
      </div>

      {/* Key Trip Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-[#F4E4EB]">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#7D6370]">
            <RouteIcon className="w-3.5 h-3.5 text-[#D6457A]" />
            <span>Road Distance</span>
          </div>
          <div className="mt-1 text-lg font-semibold text-[#231820] font-mono-num">
            {breakdown.distanceKm.toFixed(1)} km
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#7D6370]">
            <Clock className="w-3.5 h-3.5 text-[#D6457A]" />
            <span>Est. Travel Time</span>
          </div>
          <div className="mt-1 text-lg font-semibold text-[#231820] font-mono-num">
            {breakdown.durationMinutes} mins
          </div>
        </div>

        <div>
          <div className="flex items-center gap-1.5 text-xs text-[#7D6370]">
            <Fuel className="w-3.5 h-3.5 text-[#D6457A]" />
            <span>Fuel Expense</span>
          </div>
          <div className="mt-1 text-lg font-semibold text-[#231820] font-mono-num">
            {formatPeso(breakdown.fuelExpense, 2)}
          </div>
          <div className="text-[11px] text-[#846976] font-mono-num">
            {breakdown.fuelLitersUsed.toFixed(2)} L @{' '}
            {formatPeso(breakdown.gasPricePerLiter, 2)}
          </div>
        </div>

        <div>
          <div className="text-xs text-[#7D6370]">Driver Net Earnings</div>
          <div className="mt-1 text-lg font-semibold text-[#15803D] font-mono-num">
            {formatPeso(breakdown.driverNetEarnings, 2)}
          </div>
          <div className="text-[11px] text-[#846976]">
            After fuel · ~{formatPeso(breakdown.driverHourlyRate, 0)}/hr
          </div>
        </div>
      </div>

      {/* Collapsible Transparent Calculation Breakdown */}
      <div className="pt-4">
        <button
          type="button"
          onClick={() => setShowFormula((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left py-1 text-sm font-semibold text-[#231820] hover:text-[#B83265] transition-colors cursor-pointer"
        >
          <span className="inline-flex items-center gap-2">
            <Info className="w-4 h-4 text-[#D6457A]" />
            <span>How This Fare Was Calculated</span>
          </span>
          {showFormula ? (
            <ChevronUp className="w-4 h-4 text-[#7D6370]" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#7D6370]" />
          )}
        </button>

        {showFormula && (
          <div className="mt-3 space-y-2.5 text-sm">
            <div className="flex items-center justify-between py-1.5 border-b border-[#FAF0F4]">
              <span className="text-[#5E4752]">
                Minimum Base Fare (first {breakdown.baseDistanceKm.toFixed(1)}{' '}
                km)
              </span>
              <span className="font-mono-num font-medium text-[#231820]">
                {formatPeso(breakdown.baseFareAmount, 2)}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#FAF0F4]">
              <span className="text-[#5E4752]">
                Distance Fare ({breakdown.extraDistanceKm.toFixed(2)} extra km ×{' '}
                {formatPeso(rate.ratePerKm, 2)}/km)
              </span>
              <span className="font-mono-num font-medium text-[#231820]">
                {formatPeso(breakdown.distanceChargeAmount, 2)}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#FAF0F4]">
              <span className="text-[#5E4752]">
                Travel Time Allowance (
                {breakdown.distanceKm > breakdown.baseDistanceKm
                  ? `${breakdown.durationMinutes} mins × ${formatPeso(rate.ratePerMinute, 2)}/min`
                  : 'Included in base fare'}
                )
              </span>
              <span className="font-mono-num font-medium text-[#231820]">
                {formatPeso(breakdown.timeAllowanceAmount, 2)}
              </span>
            </div>

            <div className="flex items-center justify-between py-1.5 border-b border-[#FAF0F4]">
              <span className="text-[#5E4752]">
                Gasoline Price Adjustment (
                {formatPeso(breakdown.gasPricePerLiter, 2)}/L vs{' '}
                {formatPeso(breakdown.baselineGasPrice, 2)}/L base)
              </span>
              <span className="font-mono-num font-medium text-[#231820]">
                {breakdown.fuelAdjustmentAmount >= 0 ? '+' : ''}
                {formatPeso(breakdown.fuelAdjustmentAmount, 2)}
              </span>
            </div>

            <div className="flex items-center justify-between pt-1.5 font-semibold text-[#231820]">
              <span>Suggested Fair Fare (rounded to nearest ₱1)</span>
              <span className="font-mono-num text-[#B83265]">
                {formatPeso(breakdown.suggestedFairFare)}
              </span>
            </div>

            <div className="mt-3 pt-3 border-t border-[#F4E4EB] flex flex-wrap items-center justify-between gap-2 text-xs text-[#735A66]">
              <span>
                Fuel rate: {formatPeso(settings.gasoline.pricePerLiter, 2)}/L ·
                Updated{' '}
                {formatUpdatedTimestamp(settings.gasoline.lastUpdatedIso)} (
                {settings.gasoline.isUserUpdated ? 'Manual' : 'Default'})
              </span>
              <button
                type="button"
                onClick={onJumpToFuel}
                className="font-semibold text-[#B83265] hover:underline cursor-pointer"
              >
                Adjust Fuel or Rates
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
