import React, {useEffect, useState} from 'react';
import {Check, Fuel, RotateCcw, SlidersHorizontal} from 'lucide-react';
import {
  DEFAULT_FARE_SETTINGS,
  FareSettings,
  formatPeso,
  formatUpdatedTimestamp,
  VehicleRateConfig,
  VehicleType,
} from '../utils/fareCalculator';

interface FuelAndRatesSectionProps {
  settings: FareSettings;
  onUpdateGasoline: (pricePerLiter: number, fuelTypeLabel: string) => void;
  onUpdateRate: (vehicle: VehicleType, updated: VehicleRateConfig) => void;
  onResetDefaults: () => void;
}

export const FuelAndRatesSection: React.FC<FuelAndRatesSectionProps> = ({
  settings,
  onUpdateGasoline,
  onUpdateRate,
  onResetDefaults,
}) => {
  const [gasInput, setGasInput] = useState(
    settings.gasoline.pricePerLiter.toFixed(2)
  );
  const [fuelLabel, setFuelLabel] = useState(settings.gasoline.fuelTypeLabel);
  const [savedNotice, setSavedNotice] = useState(false);
  const [activeVehicleTab, setActiveVehicleTab] =
    useState<VehicleType>('motorcycle');

  useEffect(() => {
    setGasInput(settings.gasoline.pricePerLiter.toFixed(2));
    setFuelLabel(settings.gasoline.fuelTypeLabel);
  }, [settings.gasoline.pricePerLiter, settings.gasoline.fuelTypeLabel]);

  const handleSaveGas = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(gasInput);
    if (Number.isNaN(parsed) || parsed < 10 || parsed > 300) return;
    onUpdateGasoline(Number(parsed.toFixed(2)), fuelLabel.trim() || 'Gasoline');
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  const adjustGasBy = (delta: number) => {
    const current = parseFloat(gasInput) || settings.gasoline.pricePerLiter;
    const next = Math.max(20, Math.min(200, current + delta));
    const fixed = Number(next.toFixed(2));
    setGasInput(fixed.toFixed(2));
    onUpdateGasoline(fixed, fuelLabel.trim() || 'Gasoline');
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2000);
  };

  const currentRate = settings.rates[activeVehicleTab];

  const handleRateFieldChange = (
    field: keyof VehicleRateConfig,
    rawValue: string
  ) => {
    const num = parseFloat(rawValue);
    if (Number.isNaN(num) || num < 0) return;
    onUpdateRate(activeVehicleTab, {
      ...currentRate,
      [field]: num,
    });
  };

  return (
    <section
      id="fuel-and-rates"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12"
    >
      <div className="mb-8 max-w-2xl">
        <h2 className="text-2xl sm:text-3xl font-bold text-[#231820] tracking-tight">
          Gasoline Price &amp; Fare Rate Management
        </h2>
        <p className="mt-2 text-sm sm:text-base text-[#6D5360] leading-relaxed">
          Update the current pump price of gasoline in Tagum City or adjust
          motorcycle and tricycle base rates whenever local tariffs change.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Gasoline Price Card */}
        <div className="lg:col-span-5 bg-white border border-[#EED9E2] rounded-2xl p-6">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#F4E4EB]">
            <div>
              <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#231820]">
                <Fuel className="w-4 h-4 text-[#D6457A]" />
                <span>Current Gasoline Price</span>
              </div>
              <p className="mt-1 text-xs text-[#7D6370]">
                Last updated:{' '}
                <span className="font-medium text-[#231820]">
                  {formatUpdatedTimestamp(settings.gasoline.lastUpdatedIso)}
                </span>{' '}
                ·{' '}
                {settings.gasoline.isUserUpdated
                  ? 'Updated manually'
                  : 'Initial Tagum reference'}
              </p>
            </div>
            <div className="text-right">
              <div className="text-2xl font-bold text-[#B83265] font-mono-num">
                {formatPeso(settings.gasoline.pricePerLiter, 2)}
              </div>
              <div className="text-[11px] text-[#7D6370]">per liter</div>
            </div>
          </div>

          <form onSubmit={handleSaveGas} className="mt-5 space-y-4">
            <div>
              <label
                htmlFor="gas-price-input"
                className="block text-xs font-semibold text-[#5E4752] mb-1.5"
              >
                Gasoline Price (₱ per Liter)
              </label>
              <div className="flex items-center gap-2">
                <div className="relative flex-1">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#8A6D7B]">
                    ₱
                  </span>
                  <input
                    id="gas-price-input"
                    type="number"
                    step="0.10"
                    min="20"
                    max="200"
                    value={gasInput}
                    onChange={(e) => setGasInput(e.target.value)}
                    className="w-full min-h-[44px] pl-8 pr-3 bg-white border border-[#EED9E2] rounded-xl text-sm font-mono-num font-semibold text-[#231820] focus:outline-none focus:border-[#D6457A] focus:ring-2 focus:ring-[#F8D4E2]"
                  />
                </div>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#D6457A] hover:bg-[#BE3567] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Save Price
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#7D6370] mr-1">Quick adjust:</span>
              {[-2, -1, +0.5, +1, +2].map((delta) => (
                <button
                  key={delta}
                  type="button"
                  onClick={() => adjustGasBy(delta)}
                  className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#EED9E2] bg-[#FFF9FB] hover:bg-[#FDECF2] hover:border-[#E2B2C5] text-xs font-mono-num font-semibold text-[#4E3944] transition-colors cursor-pointer"
                >
                  {delta > 0 ? `+₱${delta}` : `-₱${Math.abs(delta)}`}
                </button>
              ))}
            </div>

            <div>
              <label
                htmlFor="fuel-type-input"
                className="block text-xs font-semibold text-[#5E4752] mb-1.5"
              >
                Fuel Grade Label
              </label>
              <input
                id="fuel-type-input"
                type="text"
                value={fuelLabel}
                onChange={(e) => setFuelLabel(e.target.value)}
                className="w-full min-h-[42px] px-3.5 bg-white border border-[#EED9E2] rounded-xl text-sm text-[#231820] focus:outline-none focus:border-[#D6457A] focus:ring-2 focus:ring-[#F8D4E2]"
              />
            </div>

            {savedNotice && (
              <div className="flex items-center gap-2 text-xs font-medium text-[#15803D] bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl px-3 py-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>
                  Gasoline price saved and applied to fare calculations.
                </span>
              </div>
            )}

            <p className="text-xs text-[#7D6370] leading-relaxed pt-2 border-t border-[#F4E4EB]">
              Note: Fuel prices are managed manually and stored locally in your
              browser. This calculator does not claim or connect to an automated
              live gas station price feed.
            </p>
          </form>
        </div>

        {/* Right: Adjustable Vehicle Tariff Parameters */}
        <div className="lg:col-span-7 bg-white border border-[#EED9E2] rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F4E4EB]">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-[#231820]">
              <SlidersHorizontal className="w-4 h-4 text-[#D6457A]" />
              <span>Adjustable Vehicle Fare Rates</span>
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#FFF5F8] border border-[#F1DCE5] rounded-xl">
              <button
                type="button"
                onClick={() => setActiveVehicleTab('motorcycle')}
                className={`px-3.5 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeVehicleTab === 'motorcycle'
                    ? 'bg-[#D6457A] text-white'
                    : 'text-[#6D5360] hover:text-[#231820]'
                }`}
              >
                Motorcycle
              </button>
              <button
                type="button"
                onClick={() => setActiveVehicleTab('tricycle')}
                className={`px-3.5 py-1.5 min-h-[36px] text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeVehicleTab === 'tricycle'
                    ? 'bg-[#D6457A] text-white'
                    : 'text-[#6D5360] hover:text-[#231820]'
                }`}
              >
                Tricycle
              </button>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="rate-min-fare"
                className="block text-xs font-semibold text-[#5E4752] mb-1.5"
              >
                Minimum Fare (₱) · Recommended {currentRate.recommendedMinRange}
              </label>
              <input
                id="rate-min-fare"
                type="number"
                step="1"
                min="10"
                max="100"
                value={currentRate.minimumFare}
                onChange={(e) =>
                  handleRateFieldChange('minimumFare', e.target.value)
                }
                className="w-full min-h-[44px] px-3.5 bg-white border border-[#EED9E2] rounded-xl text-sm font-mono-num font-semibold text-[#231820] focus:outline-none focus:border-[#D6457A]"
              />
              {activeVehicleTab === 'motorcycle' && (
                <div className="mt-2 flex items-center gap-2">
                  {[20, 22, 25].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        onUpdateRate('motorcycle', {
                          ...currentRate,
                          minimumFare: preset,
                        })
                      }
                      className={`px-2.5 py-1 rounded-lg text-xs font-mono-num font-semibold border transition-colors cursor-pointer ${
                        currentRate.minimumFare === preset
                          ? 'bg-[#FDECF2] border-[#D6457A] text-[#9E2452]'
                          : 'bg-white border-[#EED9E2] text-[#6D5360] hover:bg-[#FFF5F8]'
                      }`}
                    >
                      ₱{preset}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="rate-base-km"
                className="block text-xs font-semibold text-[#5E4752] mb-1.5"
              >
                Base Distance Covered (km)
              </label>
              <input
                id="rate-base-km"
                type="number"
                step="0.5"
                min="0.5"
                max="5"
                value={currentRate.baseDistanceKm}
                onChange={(e) =>
                  handleRateFieldChange('baseDistanceKm', e.target.value)
                }
                className="w-full min-h-[44px] px-3.5 bg-white border border-[#EED9E2] rounded-xl text-sm font-mono-num font-semibold text-[#231820] focus:outline-none focus:border-[#D6457A]"
              />
            </div>

            <div>
              <label
                htmlFor="rate-per-km"
                className="block text-xs font-semibold text-[#5E4752] mb-1.5"
              >
                Distance Rate Beyond Base (₱ / km)
              </label>
              <input
                id="rate-per-km"
                type="number"
                step="0.5"
                min="1"
                max="50"
                value={currentRate.ratePerKm}
                onChange={(e) =>
                  handleRateFieldChange('ratePerKm', e.target.value)
                }
                className="w-full min-h-[44px] px-3.5 bg-white border border-[#EED9E2] rounded-xl text-sm font-mono-num font-semibold text-[#231820] focus:outline-none focus:border-[#D6457A]"
              />
            </div>

            <div>
              <label
                htmlFor="rate-per-min"
                className="block text-xs font-semibold text-[#5E4752] mb-1.5"
              >
                Travel Time Allowance (₱ / minute)
              </label>
              <input
                id="rate-per-min"
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={currentRate.ratePerMinute}
                onChange={(e) =>
                  handleRateFieldChange('ratePerMinute', e.target.value)
                }
                className="w-full min-h-[44px] px-3.5 bg-white border border-[#EED9E2] rounded-xl text-sm font-mono-num font-semibold text-[#231820] focus:outline-none focus:border-[#D6457A]"
              />
            </div>

            <div>
              <label
                htmlFor="rate-efficiency"
                className="block text-xs font-semibold text-[#5E4752] mb-1.5"
              >
                Average Fuel Efficiency (km / Liter)
              </label>
              <input
                id="rate-efficiency"
                type="number"
                step="1"
                min="8"
                max="80"
                value={currentRate.fuelEfficiencyKmPerL}
                onChange={(e) =>
                  handleRateFieldChange('fuelEfficiencyKmPerL', e.target.value)
                }
                className="w-full min-h-[44px] px-3.5 bg-white border border-[#EED9E2] rounded-xl text-sm font-mono-num font-semibold text-[#231820] focus:outline-none focus:border-[#D6457A]"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={onResetDefaults}
                className="w-full min-h-[44px] px-4 rounded-xl border border-[#EED9E2] bg-[#FFF9FB] hover:bg-[#FDECF2] text-sm font-semibold text-[#5E4752] inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                <span>
                  Reset Defaults (₱
                  {DEFAULT_FARE_SETTINGS.rates[activeVehicleTab].minimumFare}{' '}
                  base)
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
