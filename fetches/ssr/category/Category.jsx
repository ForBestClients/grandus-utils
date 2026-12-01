import { reqApiHost, reqGetHeaders } from 'grandus-lib/utils';

import { arrayToPath } from 'grandus-lib/utils/filter';
import { parseGrandusApiResponse } from 'grandus-utils/fetches/ssr/apiResponse';

import { cache as cacheReact } from 'react';

import isEmpty from 'lodash/isEmpty';
import assign from 'lodash/assign';
import size from 'lodash/size';

import crypto from 'crypto';
import get from 'lodash/get';

const handleCategoryData = (category, categoryVirtual) => {
  if (isEmpty(categoryVirtual)) {
    return category;
  }

  const categoryOverride = {};

  if (categoryVirtual?.id) {
    categoryOverride.isVirtual = true;

    categoryOverride.description = categoryVirtual?.description
      ? categoryVirtual?.description
      : '';

    categoryOverride.shortDescription = categoryVirtual?.shortDescription
      ? categoryVirtual?.shortDescription
      : '';

    categoryOverride.alternativeDescription = categoryVirtual?.alternativeDescription
      ? categoryVirtual?.alternativeDescription
      : '';

    categoryOverride.childCategories = categoryVirtual?.childCategories
      ? categoryVirtual?.childCategories
      : [];

    if (categoryVirtual?.hash) {
      categoryOverride.hash = categoryVirtual?.hash;
    }

    if (categoryVirtual?.perex) {
      categoryOverride.perex = categoryVirtual?.perex;
    }

    if (
      categoryVirtual?.title &&
      categoryVirtual?.title !== categoryVirtual?.name
    ) {
      categoryOverride.title = categoryVirtual.title;
    }
  }

  return assign({ isVirtual: false }, category, categoryOverride);
};

const getCategory = cacheReact(async params => {
  const req = {};
  const category = params?.category;

  const externalUrl = `/kategoria/${category}${
    !isEmpty(params?.parameters) ? '/' : ''
  }${arrayToPath(params?.parameters)}`; //@todo paginacia

  let decodedExternalUrl = externalUrl;
  try {
    decodedExternalUrl = decodeURIComponent(externalUrl);
  } catch (e) {
    // malformed escape sequence - keep the raw value
  }

  const body = JSON.stringify({
    externalUrl: decodedExternalUrl,
  });

  const urlHash = crypto.createHash('md5').update(body).digest('hex');

  // API failures throw (see parseGrandusApiResponse): a temporarily failing
  // API must not produce a cached 404 / empty category page. Only a valid
  // response with `data: null` means the category does not exist.
  let [categoryData, categoryVirtualData] = await Promise.all([
    fetch(
      `${reqApiHost(req)}/api/v2/categories/${
        params?.category
      }?expand=childCategories,promotedProducts,${get(params,"expand","")}`,
      {
        headers: reqGetHeaders(req),
        next: { revalidate: Number(process.env.NEXT_PUBLIC_REVALIDATE) },
      },
    ).then(result =>
      parseGrandusApiResponse(result, `category ${params?.category}`),
    ),
    fetch(
      `${reqApiHost(
        req,
      )}/api/v2/categories/by-external-url?expand=childCategories,promotedProducts,${get(params,"expand","")}&cacheHash=${urlHash}`,
      {
        headers: reqGetHeaders(req),
        next: { revalidate: Number(process.env.NEXT_PUBLIC_REVALIDATE) },
        method: 'POST',
        body: body,
      },
    ).then(result =>
      parseGrandusApiResponse(result, `category by-external-url ${category}`),
    ),
  ]);

  if (!isEmpty(categoryData?.data) && !isEmpty(categoryVirtualData?.data) && isEmpty(params?.parameters)) {
    return {
      category: categoryData?.data
    };
  }

  return {
    category: handleCategoryData(categoryData?.data, categoryVirtualData?.data),
  };
});

export default getCategory;
