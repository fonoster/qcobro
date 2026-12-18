import { test } from "node:test";
import assert from "node:assert/strict";
import { Client, ValidationError } from "./index.js";

// A `fetch` that records every call. The SDK validates input before reaching
// the transport, so for invalid input this must never be invoked. Pass
// `respond` to answer a call instead of failing it.
interface RecordedCall {
  url: string;
  body: string | undefined;
}
function recordingFetch(respond?: (call: RecordedCall) => Response | Promise<Response>) {
  const calls: string[] = [];
  const requests: RecordedCall[] = [];
  const fetchImpl = (async (input: unknown, init?: { body?: unknown }) => {
    const call = { url: String(input), body: init?.body as string | undefined };
    calls.push(call.url);
    requests.push(call);
    if (respond) return respond(call);
    throw new Error("network should not be reached for invalid input");
  }) as unknown as typeof globalThis.fetch;
  return { calls, requests, fetchImpl };
}

/** A tRPC success response, batched or not, matching the request's URL. */
function trpcData(call: RecordedCall, data: unknown): Response {
  const body = call.url.includes("batch=1") ? [{ result: { data } }] : { result: { data } };
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { "content-type": "application/json" }
  });
}

function authedClient(fetchImpl: typeof globalThis.fetch) {
  return new Client({ endpoint: "http://localhost:1", fetch: fetchImpl })
    .setTokens({ accessToken: "test-token" })
    .useWorkspace("ws_test");
}

test("create rejects empty name with ValidationError and sends no request", async () => {
  const { calls, fetchImpl } = recordingFetch();
  const client = authedClient(fetchImpl);

  await assert.rejects(
    () => client.portfolios.create({ name: "", clientId: "acme" }),
    (err: unknown) => {
      assert.ok(err instanceof ValidationError);
      assert.ok(err.fieldErrors.some((f) => f.field === "name"));
      return true;
    }
  );
  assert.equal(calls.length, 0);
});

test("syncAccounts rejects an unknown mode before any request", async () => {
  const { calls, fetchImpl } = recordingFetch();
  const client = authedClient(fetchImpl);

  await assert.rejects(
    () =>
      client.portfolios.syncAccounts({
        portfolioId: "p1",
        // @ts-expect-error - exercising a runtime-invalid mode
        mode: "MERGE",
        rows: [{ externalId: "a", fullName: "Jane", outstandingBalance: 10 }]
      }),
    ValidationError
  );
  assert.equal(calls.length, 0);
});

test("syncAccounts rejects an empty rows batch before any request", async () => {
  const { calls, fetchImpl } = recordingFetch();
  const client = authedClient(fetchImpl);

  await assert.rejects(
    () => client.portfolios.syncAccounts({ portfolioId: "p1", mode: "APPEND_ONLY", rows: [] }),
    ValidationError
  );
  assert.equal(calls.length, 0);
});

test("syncAccounts sends an empty REPLACE batch (it empties the portfolio)", async () => {
  const { calls, fetchImpl } = recordingFetch();
  const client = authedClient(fetchImpl);

  // Validation passes, so the request reaches the (throwing) transport.
  await assert.rejects(
    () => client.portfolios.syncAccounts({ portfolioId: "p1", mode: "REPLACE", rows: [] }),
    (err: unknown) => !(err instanceof ValidationError)
  );
  assert.equal(calls.length, 1);
});

test("get rejects an empty id before any request", async () => {
  const { calls, fetchImpl } = recordingFetch();
  const client = authedClient(fetchImpl);

  await assert.rejects(() => client.portfolios.get({ id: "" }), ValidationError);
  assert.equal(calls.length, 0);
});

const emptySyncResult = {
  dryRun: false,
  accounts: {
    created: 0,
    updated: 0,
    returned: 0,
    corrected: 0,
    unchanged: 0,
    notFound: 0,
    left: { CAUGHT_UP: 0, PAID_OFF: 0, WRITTEN_OFF: 0, OTHER: 0, UNKNOWN: 0 },
    notListed: 0,
    inPortfolio: 0,
    cleared: {}
  },
  recentPayments: {
    created: 0,
    updated: 0,
    voided: 0,
    unchanged: 0,
    ignored: { UNKNOWN_ACCOUNT: 0, OUTSIDE_STAY: 0, TOO_OLD: 0, VOIDED: 0 }
  },
  rejected: [],
  warnings: []
};

test("sync without missingAccounts throws ValidationError and sends no request", async () => {
  // Arrange
  const { calls, fetchImpl } = recordingFetch();
  const client = authedClient(fetchImpl);

  // Act + Assert
  await assert.rejects(
    () =>
      // @ts-expect-error - exercising a runtime-missing missingAccounts
      client.portfolios.sync({
        portfolioId: "p1",
        accounts: [{ externalId: "PR-000124", status: "PAID_OFF" }]
      }),
    (err: unknown) => {
      assert.ok(err instanceof ValidationError);
      assert.deepEqual(
        err.fieldErrors.map((f) => [f.field, f.code]),
        [["missingAccounts", "REQUIRED"]]
      );
      return true;
    }
  );
  assert.equal(calls.length, 0);
});

test("sync sends an entry with a negative balance and returns the server's rejected", async () => {
  // Arrange
  const rejected = [
    {
      list: "accounts",
      index: 0,
      externalId: "PR-000123",
      errors: [{ field: "outstandingBalance", code: "INVALID_VALUE", message: "must be 0 or more" }]
    }
  ];
  const { requests, fetchImpl } = recordingFetch((call) =>
    trpcData(call, { ...emptySyncResult, rejected })
  );
  const client = authedClient(fetchImpl);
  const entry = {
    externalId: "PR-000123",
    status: "IN_PORTFOLIO" as const,
    fullName: "María Pérez",
    outstandingBalance: -5,
    outstandingPrincipal: null
  };

  // Act
  const result = await client.portfolios.sync({
    portfolioId: "p1",
    missingAccounts: "KEEP",
    accounts: [entry]
  });

  // Assert
  assert.equal(requests.length, 1);
  assert.deepEqual(JSON.parse(requests[0].body ?? "null"), {
    portfolioId: "p1",
    missingAccounts: "KEEP",
    accounts: [entry]
  });
  assert.deepEqual(result.rejected, rejected);
});

test("sync sends recentPayments and returns what the server counted", async () => {
  // Arrange
  const recentPayments = {
    ...emptySyncResult.recentPayments,
    created: 1,
    voided: 1
  };
  const { requests, fetchImpl } = recordingFetch((call) =>
    trpcData(call, { ...emptySyncResult, recentPayments })
  );
  const client = authedClient(fetchImpl);
  const payments = [
    { externalId: "PR-000124", paymentId: "RC-88120", date: "2026-12-16", amount: 2500 },
    { externalId: "PR-000117", paymentId: "RC-88031", voided: true }
  ];

  // Act
  const result = await client.portfolios.sync({
    portfolioId: "p1",
    missingAccounts: "KEEP",
    accounts: [],
    recentPayments: payments
  });

  // Assert
  assert.deepEqual(JSON.parse(requests[0].body ?? "null").recentPayments, payments);
  assert.deepEqual(result.recentPayments, recentPayments);
});

test("sync refuses an unknown key in a payment before any request", async () => {
  // Arrange
  const { calls, fetchImpl } = recordingFetch();
  const client = authedClient(fetchImpl);

  // Act + Assert
  await assert.rejects(
    () =>
      client.portfolios.sync({
        portfolioId: "p1",
        missingAccounts: "KEEP",
        accounts: [],
        // @ts-expect-error - exercising an unknown key in a payment
        recentPayments: [{ externalId: "PR-000124", paymentId: "RC-1", paidAt: "2026-12-16" }]
      }),
    (err: unknown) => {
      assert.ok(err instanceof ValidationError);
      assert.deepEqual(
        err.fieldErrors.map((f) => [f.field, f.code]),
        [["recentPayments.0.paidAt", "UNKNOWN_FIELD"]]
      );
      return true;
    }
  );
  assert.equal(calls.length, 0);
});

test("a server-side EMPTY_REMOVE is thrown as ValidationError with that code", async () => {
  // Arrange
  const validation = {
    code: "VALIDATION_ERROR",
    message: "accounts: send the accounts to remove with a leaving status",
    fieldErrors: [
      {
        field: "accounts",
        code: "EMPTY_REMOVE",
        message: "send the accounts to remove with a leaving status"
      }
    ]
  };
  const { fetchImpl } = recordingFetch(
    () =>
      new Response(
        JSON.stringify({
          error: {
            message: validation.message,
            code: -32600,
            data: {
              code: "BAD_REQUEST",
              httpStatus: 400,
              path: "portfolios.sync",
              category: "BAD_REQUEST",
              validation
            }
          }
        }),
        { status: 400, headers: { "content-type": "application/json" } }
      )
  );
  const client = authedClient(fetchImpl);

  // Act + Assert
  await assert.rejects(
    () => client.portfolios.sync({ portfolioId: "p1", missingAccounts: "REMOVE", accounts: [] }),
    (err: unknown) => {
      assert.ok(err instanceof ValidationError);
      assert.deepEqual(err.fieldErrors, validation.fieldErrors);
      return true;
    }
  );
});

test("two sync calls started together travel as two requests", async () => {
  // Arrange
  const { requests, fetchImpl } = recordingFetch((call) => trpcData(call, emptySyncResult));
  const client = authedClient(fetchImpl);
  const input = {
    portfolioId: "p1",
    missingAccounts: "KEEP" as const,
    accounts: [{ externalId: "PR-000124", status: "PAID_OFF" as const }]
  };

  // Act
  await Promise.all([client.portfolios.sync(input), client.portfolios.sync(input)]);

  // Assert
  assert.equal(requests.length, 2);
  for (const { url } of requests) {
    assert.ok(url.endsWith("/trpc/portfolios.sync"), url);
  }
});

test("listAccounts forwards search and status to the server", async () => {
  // Arrange
  const { requests, fetchImpl } = recordingFetch((call) => trpcData(call, { items: [], total: 0 }));
  const client = authedClient(fetchImpl);

  // Act
  await client.portfolios.listAccounts({ portfolioId: "p1", search: "ana", status: "UNKNOWN" });

  // Assert
  assert.equal(requests.length, 1);
  const input = JSON.parse(new URL(requests[0].url).searchParams.get("input") ?? "{}");
  assert.equal(input["0"].search, "ana");
  assert.equal(input["0"].status, "UNKNOWN");
});

test("updateAccount with only phone sends only the phone", async () => {
  // Arrange
  const { requests, fetchImpl } = recordingFetch((call) =>
    trpcData(call, { externalId: "PR-000123", phone: "+18095550188" })
  );
  const client = authedClient(fetchImpl);

  // Act
  await client.portfolios.updateAccount({
    portfolioId: "p1",
    externalId: "PR-000123",
    phone: "+18095550188"
  });

  // Assert
  assert.equal(requests.length, 1);
  assert.ok(requests[0].url.includes("/trpc/portfolios.updateAccount"), requests[0].url);
  assert.deepEqual(JSON.parse(requests[0].body ?? "null"), {
    "0": { portfolioId: "p1", externalId: "PR-000123", phone: "+18095550188" }
  });
});
