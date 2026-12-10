import http from 'k6/http';
import { check, sleep } from 'k6';
import { Rate, Trend } from 'k6/metrics';

const baseUrl = (__ENV.BASE_URL || 'http://localhost:8000').replace(/\/$/, '');
const testEmail = __ENV.K6_TEST_EMAIL || 'k6-load@local.test';
const testPassword = __ENV.K6_TEST_PASSWORD || 'NexaLoad!Test2026';
const capacityProbe = __ENV.K6_CAPACITY_PROBE === 'true';
const hundredVuProbe = __ENV.K6_HUNDRED_VU_PROBE === 'true';
const smokeProbe = __ENV.K6_SMOKE_PROBE === 'true';

const requestErrors = new Rate('nexa_request_errors');
const endpointDuration = new Trend('nexa_endpoint_duration', true);

export const options = {
  scenarios: {
    load: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: smokeProbe
        ? [
            { duration: '30s', target: 1 },
          ]
        : hundredVuProbe
        ? [
            { duration: '1m', target: 100 },
            { duration: '3m', target: 100 },
            { duration: '1m', target: 0 },
          ]
        : capacityProbe
        ? [
            { duration: '1m', target: 50 },
            { duration: '3m', target: 50 },
            { duration: '1m', target: 100 },
            { duration: '3m', target: 100 },
            { duration: '1m', target: 200 },
            { duration: '3m', target: 200 },
            { duration: '1m', target: 0 },
          ]
        : [
            { duration: '1m', target: 50 },
            { duration: '2m', target: 200 },
            { duration: '2m', target: 500 },
            { duration: '2m', target: 500 },
            { duration: '1m', target: 0 },
          ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    'http_req_failed': ['rate<0.01'],
    'http_req_duration': ['p(95)<800', 'p(99)<1500'],
    'nexa_request_errors': ['rate<0.01'],
    'nexa_endpoint_duration{endpoint:dashboard}': ['p(95)<800', 'p(99)<1500'],
    'nexa_endpoint_duration{endpoint:inventory}': ['p(95)<800', 'p(99)<1500'],
    'nexa_endpoint_duration{endpoint:sales}': ['p(95)<800', 'p(99)<1500'],
    'nexa_endpoint_duration{endpoint:clients}': ['p(95)<800', 'p(99)<1500'],
  },
};

function jsonHeaders(token) {
  return {
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${token}`,
    },
    tags: { service: 'backend' },
  };
}

function request(name, path, token) {
  const response = http.get(`${baseUrl}${path}`, {
    ...jsonHeaders(token),
    tags: {
      service: 'backend',
      endpoint: name,
    },
  });

  endpointDuration.add(response.timings.duration, { endpoint: name });
  const ok = check(response, {
    [`${name}: status is 200`]: (result) => result.status === 200,
    [`${name}: response is JSON`]: (result) => {
      try {
        JSON.parse(result.body);
        return true;
      } catch (_) {
        return false;
      }
    },
  });
  requestErrors.add(!ok);
  return response;
}

function waitForApi() {
  for (let attempt = 1; attempt <= 30; attempt += 1) {
    const response = http.get(`${baseUrl}/api/health`, {
      timeout: '5s',
      tags: { service: 'backend', endpoint: 'health' },
    });
    if (response.status === 200) {
      return;
    }
    sleep(2);
  }
  throw new Error(`API indisponível em ${baseUrl}`);
}

export function setup() {
  waitForApi();

  const registerResponse = http.post(
    `${baseUrl}/api/auth/register`,
    JSON.stringify({
      email: testEmail,
      password: testPassword,
      name: 'K6 Load Test',
      company: 'Nexa Load Test',
      termsAccepted: true,
      privacyAccepted: true,
    }),
    {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      tags: { service: 'backend', endpoint: 'register' },
      expectedStatuses: [200, 409],
    },
  );

  if (registerResponse.status !== 200 && registerResponse.status !== 409) {
    throw new Error(`Falha ao preparar conta k6: HTTP ${registerResponse.status}`);
  }

  const loginResponse = http.post(
    `${baseUrl}/api/auth/login`,
    JSON.stringify({ email: testEmail, password: testPassword }),
    {
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      tags: { service: 'backend', endpoint: 'login' },
    },
  );

  check(loginResponse, {
    'setup login: status is 200': (response) => response.status === 200,
    'setup login: access token exists': (response) => {
      try {
        return Boolean(JSON.parse(response.body).accessToken);
      } catch (_) {
        return false;
      }
    },
  });

  if (loginResponse.status !== 200) {
    throw new Error(`Falha ao autenticar conta k6: HTTP ${loginResponse.status}`);
  }

  return {
    token: JSON.parse(loginResponse.body).accessToken,
  };
}

export default function (data) {
  request('dashboard', '/api/dashboard/summary', data.token);
  sleep(0.2);
  request('inventory', '/api/inventory/stock?page=1&pageSize=50&includeInactive=true', data.token);
  sleep(0.2);
  request('sales', '/api/sales?page=1&pageSize=50', data.token);
  sleep(0.2);
  request('clients', '/api/clients?page=1&pageSize=50', data.token);
  sleep(1);
}

export function handleSummary(data) {
  delete data.setup_data;
  return {
    '/results/load-test-summary.json': JSON.stringify(data, null, 2),
  };
}
