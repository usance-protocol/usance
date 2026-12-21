use ed25519_dalek::{Signer as _, SigningKey};
use ml_dsa::{ExpandedSigningKey, MlDsa65};
use sha2::{Digest, Sha256};
use stellar_xdr::{
    HashIdPreimage, HashIdPreimageSorobanAuthorization, HostFunction, Limits, OperationBody,
    ReadXdr, ScAddress, ScBytes, ScMap, ScMapEntry, ScSymbol, ScVal, ScVec,
    SorobanAuthorizationEntry, SorobanCredentials, TransactionEnvelope, WriteXdr,
};
use usance_mldsa_verifier::CONTEXT;

#[cfg(test)]
mod test;

pub struct Keys {
    ed: SigningKey,
    pq: ExpandedSigningKey<MlDsa65>,
}

pub struct Account {
    pub address: ScAddress,
    pub ed_verifier: ScAddress,
    pub pq_verifier: ScAddress,
}

impl Keys {
    pub fn from_seeds(ed: [u8; 32], pq: [u8; 32]) -> Self {
        Keys {
            ed: SigningKey::from_bytes(&ed),
            pq: ExpandedSigningKey::<MlDsa65>::from_seed(&pq.into()),
        }
    }

    pub fn parse(text: &str) -> Result<Self, String> {
        let seeds: Vec<[u8; 32]> = text
            .lines()
            .map(|line| {
                let bytes = hex::decode(line.trim()).map_err(|e| e.to_string())?;
                bytes
                    .try_into()
                    .map_err(|_| "a seed is not 32 bytes".to_string())
            })
            .collect::<Result<_, _>>()?;
        match seeds.as_slice() {
            [ed, pq] => Ok(Keys::from_seeds(*ed, *pq)),
            _ => Err("the key file needs two lines: an Ed25519 seed and an ML-DSA seed".into()),
        }
    }

    pub fn ed_public(&self) -> [u8; 32] {
        self.ed.verifying_key().to_bytes()
    }

    pub fn pq_public(&self) -> Vec<u8> {
        self.pq.verifying_key().encode().to_vec()
    }

    pub fn pq_commitment(&self) -> [u8; 32] {
        Sha256::digest(self.pq_public()).into()
    }
}

fn symbol(name: &str) -> ScVal {
    ScVal::Symbol(ScSymbol(name.try_into().unwrap()))
}

fn bytes(data: &[u8]) -> ScVal {
    ScVal::Bytes(ScBytes(data.to_vec().try_into().unwrap()))
}

fn vec(items: Vec<ScVal>) -> ScVal {
    ScVal::Vec(Some(ScVec(items.try_into().unwrap())))
}

fn map(mut entries: Vec<(ScVal, ScVal)>) -> ScVal {
    entries.sort_by(|a, b| a.0.cmp(&b.0));
    let entries: Vec<ScMapEntry> = entries
        .into_iter()
        .map(|(key, val)| ScMapEntry { key, val })
        .collect();
    ScVal::Map(Some(ScMap(entries.try_into().unwrap())))
}

fn sha256(data: &[u8]) -> [u8; 32] {
    Sha256::digest(data).into()
}

fn xdr(value: &impl WriteXdr) -> Vec<u8> {
    value.to_xdr(Limits::none()).unwrap()
}

pub fn digest(account: &ScAddress, payload: &[u8; 32]) -> [u8; 32] {
    let preimage = map(vec![
        (symbol("account"), ScVal::Address(account.clone())),
        (symbol("context_rule_ids"), vec(vec![ScVal::U32(0)])),
        (symbol("signature_payload"), bytes(payload)),
    ]);
    sha256(&xdr(&preimage))
}

pub fn sign_entry(
    entry: &mut SorobanAuthorizationEntry,
    keys: &Keys,
    account: &Account,
    network_id: [u8; 32],
    expiration: u32,
) -> bool {
    let SorobanCredentials::Address(credentials) = &mut entry.credentials else {
        return false;
    };
    if credentials.address != account.address {
        return false;
    }
    credentials.signature_expiration_ledger = expiration;
    let preimage = HashIdPreimage::SorobanAuthorization(HashIdPreimageSorobanAuthorization {
        network_id: network_id.into(),
        nonce: credentials.nonce,
        signature_expiration_ledger: expiration,
        invocation: entry.root_invocation.clone(),
    });
    let digest = digest(&account.address, &sha256(&xdr(&preimage)));
    let ml_dsa = map(vec![
        (symbol("public_key"), bytes(&keys.pq_public())),
        (
            symbol("signature"),
            bytes(
                &keys
                    .pq
                    .sign_deterministic(&digest, CONTEXT)
                    .unwrap()
                    .encode(),
            ),
        ),
    ]);
    let signer = |verifier: &ScAddress, key: &[u8]| {
        vec(vec![
            symbol("External"),
            ScVal::Address(verifier.clone()),
            bytes(key),
        ])
    };
    let signers = map(vec![
        (
            signer(&account.ed_verifier, &keys.ed_public()),
            bytes(&keys.ed.sign(&digest).to_bytes()),
        ),
        (
            signer(&account.pq_verifier, &keys.pq_commitment()),
            bytes(&xdr(&ml_dsa)),
        ),
    ]);
    credentials.signature = map(vec![
        (symbol("context_rule_ids"), vec(vec![ScVal::U32(0)])),
        (symbol("signers"), signers),
    ]);
    true
}

pub fn sign_envelope(
    envelope: &str,
    keys: &Keys,
    account: &Account,
    passphrase: &str,
    expiration: u32,
) -> Result<String, String> {
    let mut envelope = TransactionEnvelope::from_xdr_base64(envelope.trim(), Limits::none())
        .map_err(|e| e.to_string())?;
    let TransactionEnvelope::Tx(tx) = &mut envelope else {
        return Err("not a v1 transaction".into());
    };
    let mut operations = tx.tx.operations.to_vec();
    let mut signed = 0;
    for operation in &mut operations {
        let OperationBody::InvokeHostFunction(invoke) = &mut operation.body else {
            continue;
        };
        if !matches!(invoke.host_function, HostFunction::InvokeContract(_)) {
            continue;
        }
        let mut entries = invoke.auth.to_vec();
        for entry in &mut entries {
            if sign_entry(
                entry,
                keys,
                account,
                sha256(passphrase.as_bytes()),
                expiration,
            ) {
                signed += 1;
            }
        }
        invoke.auth = entries.try_into().unwrap();
    }
    if signed == 0 {
        return Err("no authorisation entry for this account".into());
    }
    tx.tx.operations = operations.try_into().unwrap();
    envelope
        .to_xdr_base64(Limits::none())
        .map_err(|e| e.to_string())
}
