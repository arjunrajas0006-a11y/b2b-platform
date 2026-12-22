import { useCallback, useEffect, useRef, useState } from 'react';
import { api, getErrorMessage } from '../api/client.js';

/** GET a path (null loads nothing) and keep { data, meta, loading, error }. Older responses never replace newer ones. */
export function useLoad(path, params) {
  const [state, setState] = useState({ data: null, meta: null, loading: true, error: '' });
  const latest = useRef(0);
  const key = JSON.stringify(params || {});

  const reload = useCallback(async () => {
    const request = ++latest.current;
    if (!path) { setState({ data: null, meta: null, loading: false, error: '' }); return; }
    setState((current) => ({ ...current, loading: true, error: '' }));
    try {
      const { data: body } = await api.get(path, { params: JSON.parse(key) });
      if (request === latest.current) setState({ data: body.data, meta: body.meta, loading: false, error: '' });
    } catch (error) {
      if (request === latest.current) setState((current) => ({ ...current, loading: false, error: getErrorMessage(error) }));
    }
  }, [path, key]);

  useEffect(() => {
    reload();
    return () => { latest.current += 1; };
  }, [reload]);

  const setData = useCallback((data) => setState((current) => ({ ...current, data })), []);
  return { ...state, reload, setData };
}
