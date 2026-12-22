import axios from "axios";

const MAX_RETRIES = 2;
const RETRYABLE_STATUSES = new Set([500, 502, 503, 504]);
const RETRYABLE_METHODS = new Set(["get", "head", "options"]);

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new axios.CanceledError("Request canceled"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new axios.CanceledError("Request canceled"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });

const API = axios.create({
  baseURL: "http://localhost:5000/api",
  withCredentials: true,
  timeout: 15000, // 15s per attempt so slow requests don't hang forever
});

API.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const config = error.config;

    // Do not retry canceled requests or requests without config
    if (!config || axios.isCancel(error) || error.code === "ERR_CANCELED") {
      return Promise.reject(error);
    }

    const method = (config.method || "get").toLowerCase();
    const canRetryMethod =
      RETRYABLE_METHODS.has(method) || config.retry === true;

    const status = error.response?.status;
    const isNetworkOrTimeout = !error.response; // offline, DNS, ECONNABORTED
    const isRetryableError =
      isNetworkOrTimeout || RETRYABLE_STATUSES.has(status);

    config.__retryCount = config.__retryCount || 0;

    if (
      canRetryMethod &&
      isRetryableError &&
      config.__retryCount < MAX_RETRIES &&
      !config.signal?.aborted
    ) {
      config.__retryCount += 1;
      const baseDelay = 1000 * 2 ** (config.__retryCount - 1); // 1s, 2s
      const jitter = Math.floor(Math.random() * 300);
      await sleep(baseDelay + jitter, config.signal);
      return API(config);
    }

    return Promise.reject(error);
  },
);

export default API;
