import type { RegistrationConfig } from '../../config-schema';
import type { ComEmrPatientLookupResult, ComEmrSearchType } from './comemr-patient-lookup.utils';
import { normalizeComEmrLookupResults } from './comemr-patient-lookup.utils';

function buildSearchUrl(config: RegistrationConfig['comEmrPatientLookup']) {
  if (!config?.searchUrl) {
    throw new Error('ComEMR lookup search URL is not configured');
  }

  return new URL(config.searchUrl, window.location.origin).toString();
}

function buildSearchPayload(
  config: RegistrationConfig['comEmrPatientLookup'],
  _searchType: ComEmrSearchType,
  query: string,
) {
  const trimmedQuery = query.trim();
  const numericTenantId = Number(config?.tenantId);

  return {
    searchText: trimmedQuery,
    countryId: config?.countryId,
    districtId: config?.districtId,
    limit: config?.limit,
    siteId: config?.organizationId,
    skip: config?.skip,
    tenantId: Number.isNaN(numericTenantId) ? config?.tenantId : numericTenantId,
  };
}

function buildHeaders(config: RegistrationConfig['comEmrPatientLookup']) {
  const authorization = config?.authorization?.trim();
  const normalizedAuthorization =
    authorization && !/^Bearer\s+/i.test(authorization) ? `Bearer ${authorization}` : authorization;

  return {
    'Content-Type': 'application/json',
    ...(normalizedAuthorization ? { Authorization: normalizedAuthorization } : {}),
    ...(config?.client ? { client: config.client } : {}),
    ...(config?.organizationId ? { organizationId: config.organizationId } : {}),
    ...(config?.tenantId ? { tenantId: config.tenantId } : {}),
  };
}

export async function searchComEmrPatients(
  config: RegistrationConfig['comEmrPatientLookup'],
  searchType: ComEmrSearchType,
  query: string,
): Promise<Array<ComEmrPatientLookupResult>> {
  const response = await fetch(buildSearchUrl(config), {
    method: 'POST',
    credentials: 'omit',
    headers: buildHeaders(config),
    body: JSON.stringify(buildSearchPayload(config, searchType, query)),
  });

  if (!response.ok) {
    const responseText = await response.text().catch(() => '');
    throw new Error(
      `ComEMR lookup failed: ${response.status} ${response.statusText}${responseText ? ` - ${responseText}` : ''}`,
    );
  }

  return normalizeComEmrLookupResults(await response.json());
}
