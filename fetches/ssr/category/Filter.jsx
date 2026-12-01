import crypto from 'crypto';

import { reqApiHost, reqGetHeaders, reqExtractUri } from 'grandus-lib/utils';
import {
  getApiBodyFromParams,
  arrayToParams,
  isFilterPathShapeValid,
  isFilterPathValid,
} from 'grandus-lib/utils/filter';
import { parseGrandusApiResponse } from 'grandus-utils/fetches/ssr/apiResponse';

import cache, {
  getCachedDataProps,
  saveDataToCacheProps,
} from 'grandus-lib/utils/cache';

import isEmpty from 'lodash/isEmpty';
import get from 'lodash/get';

const createUrl = (fetchData, fields = null) => {
  const urlHash = crypto
    .createHash('md5')
    .update(JSON.stringify(fetchData))
    .digest('hex');

  let url = `${fetchData?.url}${
    (fetchData?.url.indexOf('?') > 0 ? '&cacheHash=' : '?cacheHash=') + urlHash
  }`;

  if (fields) {
    url = url + `&fields=${fields}`;
  }

  return url;
};

const getPromise = async (params, fields = null) => {
  const req = {
    headers: params.headers ?? {},
  };

  const search = params?.props?.params?.search;
  const category = params?.props?.params?.category;
  const parameters = params?.props?.params?.parameters;
  const marketingCampaign = params?.props?.params?.marketingCampaign;

  const body = {
    categoryName: category,
    ...getApiBodyFromParams(arrayToParams(parameters)),
  };

  if (search) {
    body.search = search;
  }

  if (marketingCampaign) {
    body.marketingCampaign = marketingCampaign;
  }

  if (get(body, 'param.marketing-set')) {
    body.marketingSets = get(body, 'param.marketing-set[0]');
    delete body.param['marketing-set'];
  }

  const fetchData = {
    url: `${reqApiHost(req)}/api/v2/filters${reqExtractUri(req?.url)}`,
    body: {
      method: 'POST',
      headers: reqGetHeaders(req),
      body: JSON.stringify(body),
    },
  };

  // API failure throws (and is therefore not saved to cache) instead of
  // returning {} - an empty filter must not end up in the ISR cache.
  return fetch(createUrl(fetchData, fields), fetchData?.body).then(result =>
    parseGrandusApiResponse(result, `filters ${category ?? marketingCampaign}`),
  );
};

export const getFilterCategoryDataPromise = async (params, fields = null) => {
  return getPromise(
    params,
    fields ??
      'selected,stores,brands,storeLocations,statuses,parameters,selectedCategory',
  );
};

export const getFilterDataPromise = async params => {
  return getPromise(params);
};

export const getFilterData = async params => {
  const cachedData = await getCachedDataProps(
    cache,
    params,
    '/grandus-utils/fetches/ssr/category/Filter.jsx',
  );

  if (!isEmpty(cachedData)) {
    return cachedData;
  }

  const data = await getFilterDataPromise(params);

  await saveDataToCacheProps(
    cache,
    data,
    params,
    '/grandus-utils/fetches/ssr/category/Filter.jsx',
  );

  return data;
};

/**
 * Validates filter path segments (/kategoria/<category>/<param>/<value>/...
 * or /akcie/<campaign>/<param>/<value>/...) against the unfiltered filter
 * data of the category / campaign.
 *
 * Returns false for unknown parameter, unknown value, odd number of segments,
 * empty segment or duplicate parameter. Throws when the filter API fails.
 *
 * @param {{category?: string, marketingCampaign?: string, parameters?: string[]}} params
 * @returns {Promise<boolean>}
 */
export const validateFilterPath = async ({
  category = null,
  marketingCampaign = null,
  parameters = [],
} = {}) => {
  if (isEmpty(parameters)) {
    return true;
  }

  if (!isFilterPathShapeValid(parameters)) {
    return false;
  }

  const baseParams = {};
  if (category) {
    baseParams.category = category;
  }
  if (marketingCampaign) {
    baseParams.marketingCampaign = marketingCampaign;
  }

  const filter = await getFilterData({ props: { params: baseParams } });

  return isFilterPathValid(parameters, filter?.data);
};

const getFilter = async params => {
  const filterData = await getFilterData(params);

  return filterData?.data;
};

export default getFilter;
