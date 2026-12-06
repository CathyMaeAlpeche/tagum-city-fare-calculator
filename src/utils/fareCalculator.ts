export type VehicleType = 'motorcycle' | 'tricycle';

export interface VehicleRateConfig {
  vehicle: VehicleType;
  label: string;
  subtitle: string;
  minimumFare: number;
  recommendedMinRange: string;
  baseDistanceKm: number;
  ratePerKm: number;
  ratePerMinute: number;
  fuelEfficiencyKmPerL: number;
  baselineGasPrice: number;
}

export interface GasolineConfig {
  pricePerLiter: number;
  fuelTypeLabel: string;
  lastUpdatedIso: string;
  isUserUpdated: boolean;
}

export interface FareSettings {
  gasoline: GasolineConfig;
  rates: Record<VehicleType, VehicleRateConfig>;
}

export interface FareBreakdown {
  vehicle: VehicleType;
  distanceKm: number;
  durationMinutes: number;
  baseDistanceKm: number;
  extraDistanceKm: number;
  baseFareAmount: number;
  distanceChargeAmount: number;
  timeAllowanceAmount: number;
  fuelAdjustmentAmount: number;
  estimatedMinFare: number;
  suggestedFairFare: number;
  estimatedMaxFare: number;
  fuelLitersUsed: number;
  fuelExpense: number;
  driverNetEarnings: number;
  driverHourlyRate: number;
  effectivePesoPerKm: number;
  gasPricePerLiter: number;
  fuelEfficiencyKmPerL: number;
  baselineGasPrice: number;
}

export const STORAGE_KEY_SETTINGS = 'tagum_fare_calc_settings_v1';

export const DEFAULT_FARE_SETTINGS: FareSettings = {
  gasoline: {
    pricePerLiter: 62.0,
    fuelTypeLabel: 'Unleaded / Regular Gasoline',
    lastUpdatedIso: new Date().toISOString(),
    isUserUpdated: false,
  },
  rates: {
    motorcycle: {
      vehicle: 'motorcycle',
      label: 'Motorcycle (Habal-Habal)',
      subtitle: 'Single motorcycle · ₱20–₱25 minimum fare',
      minimumFare: 20,
      recommendedMinRange: '₱20–₱25',
      baseDistanceKm: 1.5,
      ratePerKm: 9.0,
      ratePerMinute: 0.5,
      fuelEfficiencyKmPerL: 38,
      baselineGasPrice: 60.0,
    },
    tricycle: {
      vehicle: 'tricycle',
      label: 'Tricycle',
      subtitle: 'Point-to-point tricycle · ₱20 minimum fare',
      minimumFare: 20,
      recommendedMinRange: '₱20',
      baseDistanceKm: 1.5,
      ratePerKm: 10.5,
      ratePerMinute: 0.6,
      fuelEfficiencyKmPerL: 24,
      baselineGasPrice: 60.0,
    },
  },
};

export function loadFareSettings(): FareSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY_SETTINGS);
    if (!raw) return DEFAULT_FARE_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<FareSettings>;
    return {
      gasoline: {
        ...DEFAULT_FARE_SETTINGS.gasoline,
        ...(parsed.gasoline ?? {}),
      },
      rates: {
        motorcycle: {
          ...DEFAULT_FARE_SETTINGS.rates.motorcycle,
          ...(parsed.rates?.motorcycle ?? {}),
        },
        tricycle: {
          ...DEFAULT_FARE_SETTINGS.rates.tricycle,
          ...(parsed.rates?.tricycle ?? {}),
        },
      },
    };
  } catch {
    return DEFAULT_FARE_SETTINGS;
  }
}

export function saveFareSettings(settings: FareSettings): void {
  try {
    window.localStorage.setItem(STORAGE_KEY_SETTINGS, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

export function calculateFareBreakdown(
  distanceMeters: number,
  durationMillis: number,
  vehicle: VehicleType,
  settings: FareSettings
): FareBreakdown {
  const rate = settings.rates[vehicle];
  const gasPrice = Math.max(1, settings.gasoline.pricePerLiter);
  const efficiency = Math.max(1, rate.fuelEfficiencyKmPerL);

  const distanceKm = Math.max(0, distanceMeters / 1000);
  const durationMinutes = Math.max(1, Math.round(durationMillis / 60000));

  const extraDistanceKm = Math.max(0, distanceKm - rate.baseDistanceKm);
  const baseFareAmount = rate.minimumFare;
  const distanceChargeAmount = extraDistanceKm * rate.ratePerKm;
  const timeAllowanceAmount =
    distanceKm > rate.baseDistanceKm ? durationMinutes * rate.ratePerMinute : 0;

  const fuelLitersUsed = distanceKm / efficiency;
  const fuelExpense = fuelLitersUsed * gasPrice;

  const gasDelta = gasPrice - rate.baselineGasPrice;
  const fuelAdjustmentAmount = fuelLitersUsed * gasDelta;

  const rawSuggested =
    baseFareAmount +
    distanceChargeAmount +
    timeAllowanceAmount +
    fuelAdjustmentAmount;

  const suggestedFairFare = Math.max(
    rate.minimumFare,
    Math.round(rawSuggested)
  );

  // Lower bound protects drivers on fuel while avoiding passenger overcharging
  const rawMin =
    rate.minimumFare +
    extraDistanceKm * (rate.ratePerKm * 0.82) +
    timeAllowanceAmount * 0.5 +
    Math.max(0, fuelAdjustmentAmount * 0.85);

  const estimatedMinFare = Math.min(
    suggestedFairFare,
    Math.max(rate.minimumFare, Math.round(rawMin))
  );

  // Upper reasonable bound accounts for peak traffic, luggage, or minor detours
  const shortTripBuffer =
    vehicle === 'motorcycle' && rate.minimumFare < 25 ? 5 : 5;
  const estimatedMaxFare =
    distanceKm <= rate.baseDistanceKm
      ? Math.max(suggestedFairFare, rate.minimumFare + shortTripBuffer)
      : Math.max(suggestedFairFare + 5, Math.round(rawSuggested * 1.18));

  const driverNetEarnings = suggestedFairFare - fuelExpense;
  const driverHourlyRate =
    durationMinutes > 0 ? (driverNetEarnings / durationMinutes) * 60 : 0;
  const effectivePesoPerKm =
    distanceKm > 0 ? suggestedFairFare / distanceKm : suggestedFairFare;

  return {
    vehicle,
    distanceKm,
    durationMinutes,
    baseDistanceKm: rate.baseDistanceKm,
    extraDistanceKm,
    baseFareAmount,
    distanceChargeAmount,
    timeAllowanceAmount,
    fuelAdjustmentAmount,
    estimatedMinFare,
    suggestedFairFare,
    estimatedMaxFare,
    fuelLitersUsed,
    fuelExpense,
    driverNetEarnings,
    driverHourlyRate,
    effectivePesoPerKm,
    gasPricePerLiter: gasPrice,
    fuelEfficiencyKmPerL: efficiency,
    baselineGasPrice: rate.baselineGasPrice,
  };
}

export function formatPeso(amount: number, decimals = 0): string {
  return `₱${amount.toLocaleString('en-PH', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })}`;
}

export function formatUpdatedTimestamp(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}
