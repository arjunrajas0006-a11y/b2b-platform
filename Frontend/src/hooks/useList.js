import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useLoad } from './useLoad.js';

/** A paged list. Its filters live in the URL, so links and the Back button keep them. */
export function useList(endpoint, defaults) {
  const [params, setParams] = useSearchParams(defaults);
  const filters = useMemo(() => Object.fromEntries([...params].filter(([, value]) => value)), [params]);
  const state = useLoad(endpoint, filters);
  /** Change filters. Everything except a page change goes back to page 1. An empty value removes the filter. */
  const update = useCallback((changes) => {
    setParams((current) => Object.fromEntries(
      // An empty value stays in the URL only where it has to override a default.
      Object.entries({ ...Object.fromEntries(current), page: '', ...changes }).filter(([key, value]) => value || defaults?.[key]),
    ));
  }, [setParams]); // eslint-disable-line react-hooks/exhaustive-deps -- defaults never change
  return { ...state, endpoint, filters, update };
}
