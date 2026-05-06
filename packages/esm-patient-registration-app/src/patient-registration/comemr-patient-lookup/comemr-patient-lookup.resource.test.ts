import { searchComEmrPatients } from './comemr-patient-lookup.resource';

describe('searchComEmrPatients', () => {
  const mockFetch = jest.fn();

  beforeEach(() => {
    Object.defineProperty(window, 'fetch', {
      configurable: true,
      value: mockFetch,
      writable: true,
    });
  });

  it('posts lookup payload with configured ComEMR headers', async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        results: [{ givenName: 'Asha' }],
      }),
    } as Response);

    await searchComEmrPatients(
      {
        enabled: true,
        searchUrl: '/openmrs/spice-service/patient/search',
        searchTypeParam: 'searchType',
        queryParam: 'query',
        countryId: 1,
        districtId: 552,
        limit: 15,
        skip: 0,
        authorization: 'token',
        client: 'comemr-web',
        organizationId: 'org-123',
        tenantId: '1304',
      },
      'name',
      '  Asha  ',
    );

    expect(mockFetch).toHaveBeenCalledWith('http://localhost/openmrs/spice-service/patient/search', {
      credentials: 'omit',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token',
        client: 'comemr-web',
        organizationId: 'org-123',
        tenantId: '1304',
      },
      body: JSON.stringify({
        searchText: 'Asha',
        countryId: 1,
        districtId: 552,
        limit: 15,
        siteId: 'org-123',
        skip: 0,
        tenantId: 1304,
      }),
    });
  });
});
