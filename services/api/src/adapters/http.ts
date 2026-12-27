import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import swagger from "@fastify/swagger";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import {
  hasZodFastifySchemaValidationErrors,
  jsonSchemaTransform,
  serializerCompiler,
  validatorCompiler,
  type ZodTypeProvider,
} from "fastify-type-provider-zod";
import { z } from "zod";

import {
  account,
  auctionDetail,
  auctionSummary,
  calendar,
  faucetGrant,
  market,
  page,
  problem,
  rate,
  sale,
  series,
  status,
  vaultClaim,
  vaultLender,
  vaultQueued,
} from "@usance/api-schema";
import {
  addressParam,
  auctionsQuery,
  faucetBody,
  idParam,
  pageQuery,
  salesQuery,
  termParam,
  queuedQuery,
  vaultClaimsQuery,
} from "@usance/api-schema/requests";
import type { Faucet } from "../ports/faucet.js";
import type { Reads } from "../ports/reads.js";

export interface HttpOptions {
  origins: string[];
  requestsPerMinute: number;
  logLevel: "silent" | "info" | "warn" | "error";
  trustProxy?: boolean;
  faucet?: Faucet | null;
  faucetPerMinute?: number;
}

const failure = (code: string, message: string) => ({ error: { code, message } });

export async function buildApp(reads: Reads, options: HttpOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: { level: options.logLevel },
    bodyLimit: 1_024,
    connectionTimeout: 10_000,
    requestTimeout: 30_000,
    trustProxy: options.trustProxy ?? false,
  });
  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);

  await app.register(cors, { origin: options.origins, methods: ["GET", "POST"] });
  await app.register(rateLimit, { max: options.requestsPerMinute, timeWindow: "1 minute" });
  await app.register(swagger, {
    openapi: {
      info: {
        title: "Usance API",
        description: "History of the Usance market, and the Testnet collateral faucet.",
        version: "1.0.0",
      },
    },
    transform: jsonSchemaTransform,
  });

  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (hasZodFastifySchemaValidationErrors(error)) {
      return reply
        .code(400)
        .send(failure("invalid_request", "the request does not match the published schema"));
    }
    if (error.statusCode === 429) {
      return reply.code(429).send(failure("rate_limited", "too many requests; try again shortly"));
    }
    request.log.error({ err: error }, "request failed");
    return reply.code(500).send(failure("internal", "the request could not be answered"));
  });
  app.setNotFoundHandler((_request, reply) =>
    reply.code(404).send(failure("not_found", "no such route"))
  );

  const api = app.withTypeProvider<ZodTypeProvider>();
  const missing = { 404: problem };

  api.get(
    "/v1/auctions",
    {
      schema: { querystring: auctionsQuery, response: { 200: page(auctionSummary) } },
    },
    async (request) => reads.auctions(request.query)
  );

  api.get(
    "/v1/auctions/:id",
    {
      schema: { params: idParam, response: { 200: auctionDetail, ...missing } },
    },
    async (request, reply) => {
      const found = await reads.auction(request.params.id);
      return found ?? reply.code(404).send(failure("not_found", "no such auction"));
    }
  );

  api.get(
    "/v1/rates/:termDays",
    {
      schema: { params: termParam, querystring: pageQuery, response: { 200: page(rate) } },
    },
    async (request) => reads.rates(request.params.termDays, request.query)
  );

  api.get(
    "/v1/accounts/:address",
    {
      schema: { params: addressParam, response: { 200: account } },
    },
    async (request) => reads.account(request.params.address)
  );

  api.get(
    "/v1/series/:id",
    {
      schema: { params: idParam, response: { 200: series, ...missing } },
    },
    async (request, reply) => {
      const found = await reads.series(request.params.id);
      return found ?? reply.code(404).send(failure("not_found", "no such series"));
    }
  );

  api.get(
    "/v1/sales",
    {
      schema: { querystring: salesQuery, response: { 200: page(sale) } },
    },
    async (request) => {
      const { open, ...rest } = request.query;
      return reads.sales({ ...rest, open: open === undefined ? undefined : open === "true" });
    }
  );

  api.get(
    "/v1/calendars",
    {
      schema: { response: { 200: z.object({ items: z.array(calendar) }) } },
    },
    async () => ({ items: await reads.calendars() })
  );

  api.get(
    "/v1/markets",
    {
      schema: { response: { 200: z.object({ items: z.array(market) }) } },
    },
    async () => ({ items: await reads.markets() })
  );

  api.get("/v1/status", { schema: { response: { 200: status } } }, async () => reads.status());

  api.get(
    "/v1/vault/queued",
    {
      schema: { querystring: queuedQuery, response: { 200: page(vaultQueued) } },
    },
    async (request) => reads.vaultQueued(request.query)
  );

  api.get(
    "/v1/vault/claims",
    {
      schema: { querystring: vaultClaimsQuery, response: { 200: page(vaultClaim) } },
    },
    async (request) => reads.vaultClaims(request.query)
  );

  api.get(
    "/v1/vault/lenders/:address",
    {
      schema: { params: addressParam, response: { 200: vaultLender } },
    },
    async (request) => reads.vaultLender(request.params.address)
  );

  api.post(
    "/v1/faucet",
    {
      schema: {
        body: faucetBody,
        response: { 200: faucetGrant, 409: problem, 429: problem, 502: problem, 503: problem },
      },
      config: { rateLimit: { max: options.faucetPerMinute ?? 6, timeWindow: "1 minute" } },
    },
    async (request, reply) => {
      const faucet = options.faucet ?? null;
      if (faucet === null) {
        return reply.code(503).send(failure("faucet_off", "the faucet is not running here"));
      }
      let grant;
      try {
        grant = await faucet.grant(request.body.address, request.ip);
      } catch (error) {
        request.log.error({ err: error }, "faucet grant failed");
        return reply
          .code(502)
          .send(failure("chain_failed", "Testnet did not accept the grant; try again shortly"));
      }
      if (grant.kind === "refused") {
        return reply.code(grant.status).send(failure(grant.code, grant.message));
      }
      return { hash: grant.hash, assets: grant.assets };
    }
  );

  api.get("/health", { schema: { hide: true } }, async (_request, reply) => {
    const ok = await reads.alive().catch((error: unknown) => {
      app.log.error({ err: error }, "database unreachable");
      return false;
    });
    return reply.code(ok ? 200 : 503).send({ healthy: ok });
  });

  api.get("/openapi.json", { schema: { hide: true } }, async () => app.swagger());

  await app.ready();
  return app;
}
