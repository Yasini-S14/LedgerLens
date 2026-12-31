import { useCallback, useEffect, useState } from 'react';
import { FilingsValidationError, processFilingsDataset } from '../lib/dataEngine';
import type { ProcessedDataset } from '../types/filings';

export interface FilingsLoadState {
  status: 'loading' | 'success' | 'empty' | 'error';
  data: ProcessedDataset | null;
  errorMessage: string | null;
  errorDetail: string | null;
  reload: () => void;
}

const FILINGS_ENDPOINT = '/data/filings.json';

export function useFilingsData(): FilingsLoadState {
  const [status, setStatus] = useState<FilingsLoadState['status']>('loading');
  const [data, setData] = useState<ProcessedDataset | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorDetail, setErrorDetail] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  const reload = useCallback(() => {
    setAttempt((n) => n + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      setStatus('loading');
      setErrorMessage(null);
      setErrorDetail(null);

      try {
        const res = await fetch(FILINGS_ENDPOINT, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });

        if (!res.ok) {
          throw new Error(`Unable to fetch ${FILINGS_ENDPOINT} (HTTP ${res.status} ${res.statusText}).`);
        }

        const rawText = await res.text();
        if (!rawText.trim()) {
          throw new FilingsValidationError('The filings JSON file is empty.');
        }

        let parsedJson: unknown;
        try {
          parsedJson = JSON.parse(rawText);
        } catch (jsonErr) {
          throw new FilingsValidationError(
            jsonErr instanceof Error
              ? `Malformed JSON syntax: ${jsonErr.message}`
              : 'The filings file contains malformed JSON.'
          );
        }

        const processed = processFilingsDataset(parsedJson);

        if (processed.allFilings.length === 0) {
          setData(processed);
          setStatus('empty');
          return;
        }

        setData(processed);
        setStatus('success');
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof FilingsValidationError) {
          setErrorMessage('Data Validation Error');
          setErrorDetail(err.message);
        } else {
          setErrorMessage('Unable to Load Filings Dossier');
          setErrorDetail(err instanceof Error ? err.message : 'An unexpected error occurred while loading filings.');
        }
        setData(null);
        setStatus('error');
      }
    }

    load();
    return () => controller.abort();
  }, [attempt]);

  return { status, data, errorMessage, errorDetail, reload };
}
