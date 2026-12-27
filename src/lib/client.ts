export interface ApiErrorShape {
  error?: { code?: string; message?: string };
}

export async function apiFetch<T>(
  url: string,
  init: (RequestInit & { json?: unknown; form?: FormData }) | undefined = undefined,
): Promise<T> {
  const options: RequestInit = { method: init?.method ?? "GET", credentials: "same-origin" };
  if (init?.form) {
    options.body = init.form;
  } else if (init?.json !== undefined) {
    options.headers = { "Content-Type": "application/json" };
    options.body = JSON.stringify(init.json);
    options.method = init.method ?? "POST";
  } else if (init?.body) {
    options.body = init.body;
    options.headers = init.headers;
  }
  if (init?.headers && init?.json === undefined) options.headers = init.headers;
  if (init?.signal) options.signal = init.signal;

  let res: Response;
  try {
    res = await fetch(url, options);
  } catch {
    throw new Error("Network error. Check your connection and try again.");
  }
  const data = (await res.json().catch(() => ({}))) as T & ApiErrorShape;
  if (!res.ok) {
    throw new Error(data.error?.message || `Request failed (${res.status}).`);
  }
  return data;
}
