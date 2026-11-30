import { apiGet } from '../src/api/httpClient';
import {
  getClimateIndicators,
  getClimateSummary,
} from '../src/features/climate/climateService';
import {
  ahmedabadIndicators,
  ahmedabadSummary,
} from '../src/test-utils/climateFixtures';

jest.mock('../src/api/httpClient', () => ({ apiGet: jest.fn() }));

const mockedApiGet = apiGet as jest.MockedFunction<typeof apiGet>;

describe('climateService', () => {
  it('asks /climate/summary for one location and returns the data', async () => {
    mockedApiGet.mockResolvedValue({ data: ahmedabadSummary, meta: {} });
    const signal = new AbortController().signal;

    const result = await getClimateSummary(1, signal);

    expect(result).toBe(ahmedabadSummary);
    expect(mockedApiGet).toHaveBeenCalledWith('/climate/summary', {
      params: { locationId: 1 },
      signal,
    });
  });

  it('asks /climate/indicators for one location and returns the data', async () => {
    mockedApiGet.mockResolvedValue({ data: ahmedabadIndicators, meta: {} });

    const result = await getClimateIndicators(7);

    expect(result).toBe(ahmedabadIndicators);
    expect(mockedApiGet).toHaveBeenCalledWith('/climate/indicators', {
      params: { locationId: 7 },
      signal: undefined,
    });
  });
});
