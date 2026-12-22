import { useState } from 'react';
import { getErrorMessage } from '../api/client.js';
import { useToast } from '../context/ToastContext.jsx';

/** Run a request after an optional question, show the result and call `after`. */
export function useAction(after) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const run = async (question, request) => {
    if (question && !window.confirm(question)) return;
    setBusy(true);
    try {
      const response = await request();
      toast(response.data.message);
      await after?.(response);
    } catch (error) { toast(getErrorMessage(error), 'error'); }
    finally { setBusy(false); }
  };
  return { busy, run };
}
