import {
  Address,
  authorizeEntry,
  BASE_FEE,
  hash,
  Operation,
  rpc,
  TransactionBuilder,
  xdr,
  type Keypair,
  type Transaction,
} from "@stellar/stellar-sdk";

export interface AgentAccount {
  account: string;
  verifier: string;
  keypair: Keypair;
  rules: ReadonlyMap<string, number>;
}

type ScVal = xdr.ScVal;

const symbol = (name: string) => xdr.ScVal.scvSymbol(name);
const u32s = (ids: readonly number[]) => xdr.ScVal.scvVec(ids.map((id) => xdr.ScVal.scvU32(id)));

function struct(fields: Record<string, ScVal>): ScVal {
  return xdr.ScVal.scvMap(
    Object.keys(fields)
      .sort()
      .map(
        (name) =>
          new xdr.ScMapEntry({ key: symbol(name), val: fields[name] ?? xdr.ScVal.scvVoid() })
      )
  );
}

export function externalSigner(verifier: string, publicKey: Uint8Array): ScVal {
  return xdr.ScVal.scvVec([
    symbol("External"),
    new Address(verifier).toScVal(),
    xdr.ScVal.scvBytes(publicKey),
  ]);
}

export function authDigest(
  account: string,
  payload: Uint8Array,
  ruleIds: readonly number[]
): Uint8Array {
  return hash(
    struct({
      account: new Address(account).toScVal(),
      context_rule_ids: u32s(ruleIds),
      signature_payload: xdr.ScVal.scvBytes(payload),
    }).toXdr()
  );
}

export function contractsIn(invocation: xdr.SorobanAuthorizedInvocation): string[] {
  const fn = invocation.function;
  const own =
    fn.type === "sorobanAuthorizedFunctionTypeContractFn"
      ? Address.fromScAddress(fn.contractFn.contractAddress).toString()
      : "a contract creation";
  return [own, ...invocation.subInvocations.flatMap(contractsIn)];
}

export function ruleIdsFor(
  invocation: xdr.SorobanAuthorizedInvocation,
  rules: ReadonlyMap<string, number>
): number[] {
  return contractsIn(invocation).map((contract) => {
    const id = rules.get(contract);
    if (id === undefined)
      throw new Error(`The agent has no rule for ${contract}, so it will not sign.`);
    return id;
  });
}

export function agentSignature(
  agent: AgentAccount,
  payload: Uint8Array,
  ruleIds: readonly number[]
): ScVal {
  const signature = agent.keypair.sign(authDigest(agent.account, payload, ruleIds));
  return struct({
    context_rule_ids: u32s(ruleIds),
    signers: xdr.ScVal.scvMap([
      new xdr.ScMapEntry({
        key: externalSigner(agent.verifier, agent.keypair.rawPublicKey()),
        val: xdr.ScVal.scvBytes(signature),
      }),
    ]),
  });
}

export async function signForAgent(
  entry: xdr.SorobanAuthorizationEntry,
  agent: AgentAccount,
  validUntilLedger: number,
  passphrase: string
): Promise<xdr.SorobanAuthorizationEntry> {
  const ruleIds = ruleIdsFor(entry.rootInvocation, agent.rules);
  return authorizeEntry(
    entry,
    async (_preimage, payload) => ({ signatureScVal: agentSignature(agent, payload, ruleIds) }),
    validUntilLedger,
    passphrase,
    agent.account
  );
}

export function addressOf(entry: xdr.SorobanAuthorizationEntry): string | null {
  const credentials = entry.credentials;
  if (credentials.type === "sorobanCredentialsAddress") {
    return Address.fromScAddress(credentials.address.address).toString();
  }
  if (credentials.type === "sorobanCredentialsAddressV2") {
    return Address.fromScAddress(credentials.addressV2.address).toString();
  }
  return null;
}

const VALID_FOR_LEDGERS = 60;

export function contractErrors(events: readonly { toXdrObject(): unknown }[]): number[] {
  const codes: number[] = [];
  const text = JSON.stringify(
    events.map((event) => event.toXdrObject()),
    (_key, value: unknown) => (typeof value === "bigint" ? value.toString() : value)
  );
  for (const match of text.matchAll(/"contractCode":(\d+)/g)) {
    const code = Number(match[1]);
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

export async function sendAsAccount(
  network: { rpcUrl: string; passphrase: string },
  payer: Keypair,
  built: Transaction,
  signer: AgentAccount
): Promise<{ hash: string; ledger: number; returnValue: xdr.ScVal | undefined }> {
  const server = new rpc.Server(network.rpcUrl);
  const operation = built.operations[0];
  if (
    built.operations.length !== 1 ||
    operation === undefined ||
    operation.type !== "invokeHostFunction"
  ) {
    throw new Error("Only a single contract call can be sent as the account.");
  }
  const build = async (auth: xdr.SorobanAuthorizationEntry[]) =>
    new TransactionBuilder(await server.getAccount(payer.publicKey()), {
      fee: BASE_FEE,
      networkPassphrase: network.passphrase,
    })
      .addOperation(Operation.invokeHostFunction({ func: operation.func, auth }))
      .setTimeout(120)
      .build();
  const first = await server.simulateTransaction(await build([]));
  if (rpc.Api.isSimulationError(first))
    throw new Error(`Testnet refused the transaction: ${first.error}`);
  const latest = await server.getLatestLedger();
  const until = latest.sequence + VALID_FOR_LEDGERS;
  const auth = await Promise.all(
    (first.result?.auth ?? []).map((entry) =>
      addressOf(entry) === signer.account
        ? signForAgent(entry, signer, until, network.passphrase)
        : entry
    )
  );
  const signed = await build(auth);
  const second = await server.simulateTransaction(signed);
  if (rpc.Api.isSimulationError(second)) {
    const codes = contractErrors(second.events);
    const detail =
      codes.length === 0 ? "" : ` (contract errors ${codes.map((code) => `#${code}`).join(", ")})`;
    throw new Error(`The account refused the transaction: ${second.error}${detail}`);
  }
  const ready = rpc.assembleTransaction(signed, second).build();
  ready.sign(payer);
  const sent = await server.sendTransaction(ready);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new Error(`Testnet did not accept the transaction (${sent.status}).`);
  }
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`The transaction ${sent.hash} did not succeed (${result.status}).`);
  }
  return { hash: sent.hash, ledger: result.ledger, returnValue: result.returnValue };
}

export async function sendFromSource(
  network: { rpcUrl: string; passphrase: string },
  payer: Keypair,
  operation: xdr.Operation
): Promise<{ hash: string; ledger: number; returnValue: xdr.ScVal | undefined }> {
  const server = new rpc.Server(network.rpcUrl);
  const tx = new TransactionBuilder(await server.getAccount(payer.publicKey()), {
    fee: BASE_FEE,
    networkPassphrase: network.passphrase,
  })
    .addOperation(operation)
    .setTimeout(120)
    .build();
  const prepared = await server.prepareTransaction(tx);
  prepared.sign(payer);
  const sent = await server.sendTransaction(prepared);
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new Error(`Testnet did not accept the transaction (${sent.status}).`);
  }
  const result = await server.pollTransaction(sent.hash, { attempts: 30 });
  if (result.status !== rpc.Api.GetTransactionStatus.SUCCESS) {
    throw new Error(`The transaction ${sent.hash} did not succeed (${result.status}).`);
  }
  return { hash: sent.hash, ledger: result.ledger, returnValue: result.returnValue };
}
