import type { AxiosError } from 'axios';

interface PydanticError {
  loc?: (string | number)[];
  msg?: string;
}

interface ApiErrorResponse {
  detail?: string | PydanticError[];
  message?: string;
  error?: string;
}

interface ErrorWithResponse {
  response?: { status?: number; data?: { detail?: unknown } };
}

function responseOf(error: unknown) {
  return typeof error === 'object' && error !== null
    ? (error as ErrorWithResponse).response
    : undefined;
}

/** The raw `detail` field from a FastAPI error response, if any. */
export function getErrorDetailRaw(error: unknown): unknown {
  return responseOf(error)?.data?.detail;
}

/** The `detail` message from a FastAPI error response, when it is a plain string. */
export function getErrorDetail(error: unknown): string | undefined {
  const detail = getErrorDetailRaw(error);
  return typeof detail === 'string' ? detail : undefined;
}

export function getErrorStatus(error: unknown): number | undefined {
  return responseOf(error)?.status;
}

/** A message for display, covering axios errors, FastAPI validation errors and plain Errors. */
export const getErrorMessage = (error: unknown): string => {
  if (error && typeof error === 'object' && 'isAxiosError' in error) {
    const axiosError = error as AxiosError<ApiErrorResponse>;

    if (axiosError.response?.data) {
      const data = axiosError.response.data;

      if (data.detail) {
        if (Array.isArray(data.detail)) {
          return data.detail
            .map((err) => {
              const field = err.loc?.[err.loc.length - 1];
              const msg = (err.msg || String(err)).replace(/^(String|Value) /i, '');
              return field ? `${field}: ${msg}` : msg;
            })
            .join('; ');
        }
        return data.detail;
      }

      if (data.message) {
        return data.message;
      }

      if (data.error) {
        return data.error;
      }

      if (typeof data === 'string') {
        return data;
      }
    }

    if (axiosError.response?.statusText) {
      return axiosError.response.statusText;
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return 'An unexpected error occurred';
};
