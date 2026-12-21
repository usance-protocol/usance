use std::io::Read;

use stellar_xdr::ScAddress;
use usance_sign::{sign_envelope, Account, Keys};

fn address(text: &str) -> Result<ScAddress, String> {
    text.parse().map_err(|_| format!("not an address: {text}"))
}

fn run(args: &[String]) -> Result<String, String> {
    let keys = |path: &str| {
        std::fs::read_to_string(path)
            .map_err(|e| format!("{path}: {e}"))
            .and_then(|text| Keys::parse(&text))
    };
    match args {
        [command, path] if command == "public" => {
            let keys = keys(path)?;
            Ok(format!(
                "{} {}",
                hex::encode(keys.ed_public()),
                hex::encode(keys.pq_commitment())
            ))
        }
        [command, path, account, ed_verifier, pq_verifier, expiration, passphrase]
            if command == "auth" =>
        {
            let account = Account {
                address: address(account)?,
                ed_verifier: address(ed_verifier)?,
                pq_verifier: address(pq_verifier)?,
            };
            let expiration = expiration.parse().map_err(|_| "expiration is a ledger number")?;
            let mut envelope = String::new();
            std::io::stdin()
                .read_to_string(&mut envelope)
                .map_err(|e| e.to_string())?;
            sign_envelope(&envelope, &keys(path)?, &account, passphrase, expiration)
        }
        _ => Err("usage: usance-sign public <keys> | usance-sign auth <keys> <account> <ed25519 verifier> <ml-dsa verifier> <expiration ledger> <network passphrase>".into()),
    }
}

fn main() {
    let args: Vec<String> = std::env::args().skip(1).collect();
    match run(&args) {
        Ok(output) => println!("{output}"),
        Err(error) => {
            eprintln!("{error}");
            std::process::exit(1);
        }
    }
}
