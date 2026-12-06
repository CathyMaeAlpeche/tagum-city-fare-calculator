/**
 * Tier 2 quota detection helper for Google Maps Platform async SDK and REST calls.
 * Triggers the global 'gmp-quota-exceeded' event only on true quota/auth exhaustion,
 * never on normal empty results (ZERO_RESULTS / 404).
 */
export function checkAndDispatchQuotaError(err: unknown): boolean {
  const message =
    err instanceof Error
      ? `${err.name} ${err.message}`
      : typeof err === 'string'
        ? err
        : JSON.stringify(err ?? '');

  const normalized = message.toUpperCase();
  const isQuotaError =
    normalized.includes('RESOURCE_EXHAUSTED') ||
    normalized.includes('OVER_QUERY_LIMIT') ||
    normalized.includes('OVERQUOTAMAPERROR') ||
    normalized.includes('QUOTAEXCEEDED') ||
    normalized.includes('429');

  if (isQuotaError) {
    window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    return true;
  }

  return false;
}
