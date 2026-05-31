import { useReportError } from "@/sdk/reportError";
import { useEffect, useState } from "react";
import { useWorkspace } from "./useStorage";
import { useT } from "@/i18n";

export function useDocumentPdfUrl(
  documentId: string | null | undefined,
  epoch = 0,
): {
  url: string | null;
  error: string | null;
  loading: boolean;
} {
  const t = useT();
  const workspace = useWorkspace();
  const reportError = useReportError();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(documentId));

  useEffect(() => {
    if (!documentId) {
      setUrl(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    (async () => {
      try {
        const next = await workspace.getDocumentObjectUrl(documentId);
        if (!cancelled) {
          setUrl(next);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setUrl(null);
          setError(workspace.formatError(err, t));
          reportError(err);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;

    };
  }, [documentId, epoch, workspace]);

  return { url, error, loading };
}

export function useGeneratedPdfUrl(generatedId: string | null | undefined): {
  url: string | null;
  error: string | null;
  loading: boolean;
} {
  const t = useT();
  const workspace = useWorkspace();
  const reportError = useReportError();
  const [url, setUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(generatedId));

  useEffect(() => {
    if (!generatedId) {
      setUrl(null);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const next = await workspace.getGeneratedObjectUrl(generatedId);
        if (!cancelled) {
          setUrl(next);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(workspace.formatError(err, t));
          reportError(err);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [generatedId, workspace]);

  return { url, error, loading };
}
